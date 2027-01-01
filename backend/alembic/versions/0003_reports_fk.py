"""add foreign key on reports.item_id with ON DELETE SET NULL

Revision ID: 0003_reports_fk
Revises: 0002_returned_items
Create Date: 2026-12-24
"""
from alembic import op
import sqlalchemy as sa

revision = "0003_reports_fk"
down_revision = "0002_returned_items"
branch_labels = None
depends_on = None

CONSTRAINT_NAME = "fk_reports_item_id_items"


def _has_reports_item_fk() -> bool:
    inspector = sa.inspect(op.get_bind())
    for fk in inspector.get_foreign_keys("reports"):
        if (
            fk.get("referred_table") == "items"
            and fk.get("constrained_columns") == ["item_id"]
        ):
            return True
    return False


def upgrade() -> None:
    # Clean up any dangling orphan references before adding the constraint
    op.execute(
        "UPDATE reports SET item_id = NULL "
        "WHERE item_id IS NOT NULL AND item_id NOT IN (SELECT id FROM items)"
    )

    if not _has_reports_item_fk():
        with op.batch_alter_table("reports") as batch_op:
            batch_op.create_foreign_key(
                CONSTRAINT_NAME,
                "items",
                ["item_id"],
                ["id"],
                ondelete="SET NULL",
            )


def downgrade() -> None:
    inspector = sa.inspect(op.get_bind())
    for fk in inspector.get_foreign_keys("reports"):
        if fk.get("name") == CONSTRAINT_NAME:
            with op.batch_alter_table("reports") as batch_op:
                batch_op.drop_constraint(CONSTRAINT_NAME, type_="foreignkey")
            break
