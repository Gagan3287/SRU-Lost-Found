"""add permanent stats_counter table

Revision ID: 0004_stats_counter
Revises: 0003_reports_fk
Create Date: 2026-12-24
"""
from alembic import op
import sqlalchemy as sa

revision = "0004_stats_counter"
down_revision = "0003_reports_fk"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    if not inspector.has_table("stats_counter"):
        op.create_table(
            "stats_counter",
            sa.Column("id", sa.Integer, primary_key=True),
            sa.Column("total_reunited", sa.Integer, nullable=False, server_default="0"),
        )

    existing = bind.execute(
        sa.text("SELECT id FROM stats_counter WHERE id = 1")
    ).first()
    if existing is None:
        current_count = bind.execute(
            sa.text("SELECT COUNT(*) FROM returned_items")
        ).scalar() or 0
        bind.execute(
            sa.text("INSERT INTO stats_counter (id, total_reunited) VALUES (1, :cnt)"),
            {"cnt": int(current_count)},
        )


def downgrade() -> None:
    inspector = sa.inspect(op.get_bind())
    if inspector.has_table("stats_counter"):
        op.drop_table("stats_counter")
