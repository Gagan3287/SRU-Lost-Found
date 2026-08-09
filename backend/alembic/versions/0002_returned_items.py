"""add returned_items table

Revision ID: 0002_returned_items
Revises: 0001_initial
Create Date: 2026-08-09
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0002_returned_items"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "returned_items",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("original_item_id", sa.String(36), nullable=False),
        sa.Column("type", sa.String(16), nullable=False),
        sa.Column("category", sa.String(64), nullable=False),
        sa.Column("custom_item_name", sa.String(128), nullable=True),
        sa.Column("block", sa.String(64), nullable=False),
        sa.Column("room", sa.String(64), nullable=True),
        sa.Column("date_occurred", sa.Date, nullable=False),
        sa.Column("time_occurred", sa.String(16), nullable=False),
        sa.Column("poster_contact", sa.String(20), nullable=False),
        sa.Column("claimer_roll_no", sa.String(32), nullable=True),
        sa.Column("claimer_contact", sa.String(20), nullable=True),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_index("ix_returned_items_resolved_at", "returned_items", ["resolved_at"])
    op.create_index("ix_returned_items_expires_at", "returned_items", ["expires_at"])


def downgrade() -> None:
    op.drop_table("returned_items")
