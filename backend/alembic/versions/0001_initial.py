"""initial schema

Revision ID: 0001_initial
Revises:
Create Date: 2026-08-08
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS pgcrypto")

    op.create_table(
        "items",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("manage_token", postgresql.UUID(as_uuid=True), nullable=False, server_default=sa.text("gen_random_uuid()")),
        sa.Column("type", sa.Enum("lost", "found", name="itemtype"), nullable=False),
        sa.Column("category", sa.String(64), nullable=False),
        sa.Column("custom_item_name", sa.String(128), nullable=True),
        sa.Column("model_description", sa.String(256), nullable=True),
        sa.Column("block", sa.String(64), nullable=False),
        sa.Column("room", sa.String(64), nullable=True),
        sa.Column("date_occurred", sa.Date, nullable=False),
        sa.Column("time_occurred", sa.String(16), nullable=False),
        sa.Column("contact_number", sa.String(20), nullable=False),
        sa.Column("description", sa.Text, nullable=True),
        sa.Column("image_url", sa.String(512), nullable=True),
        sa.Column("status", sa.Enum("active", "resolved", "expired", name="itemstatus"), nullable=False, server_default="active"),
        sa.Column("claimer_roll_no", sa.String(32), nullable=True),
        sa.Column("claimer_contact", sa.String(20), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_index("ix_items_manage_token", "items", ["manage_token"], unique=True)
    op.create_index("ix_items_status", "items", ["status"])
    op.create_index("ix_items_created_at", "items", ["created_at"])
    op.create_index("ix_items_category", "items", ["category"])
    op.create_index("ix_items_block_status", "items", ["block", "status"])
    op.create_index("ix_items_type_status", "items", ["type", "status"])
    op.create_index("ix_items_expires_at", "items", ["expires_at"])

    op.create_table(
        "reports",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("item_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("reported_contact", sa.String(20), nullable=True),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
    )


def downgrade() -> None:
    op.drop_table("reports")
    op.drop_table("items")
    op.execute("DROP TYPE IF EXISTS itemtype")
    op.execute("DROP TYPE IF EXISTS itemstatus")
