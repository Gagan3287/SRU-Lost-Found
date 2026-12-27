"""add total_visits column to stats_counter

Revision ID: 0005_stats_visits
Revises: 0004_stats_counter
Create Date: 2026-12-27
"""
from alembic import op
import sqlalchemy as sa

revision = "0005_stats_visits"
down_revision = "0004_stats_counter"
branch_labels = None
depends_on = None


def _has_column(table_name: str, column_name: str) -> bool:
    inspector = sa.inspect(op.get_bind())
    return any(col.get("name") == column_name for col in inspector.get_columns(table_name))


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)

    if not inspector.has_table("stats_counter"):
        op.create_table(
            "stats_counter",
            sa.Column("id", sa.Integer, primary_key=True),
            sa.Column("total_reunited", sa.Integer, nullable=False, server_default="0"),
            sa.Column("total_visits", sa.Integer, nullable=False, server_default="0"),
        )
        bind.execute(
            sa.text("INSERT INTO stats_counter (id, total_reunited, total_visits) VALUES (1, 0, 0)")
        )
        return

    if not _has_column("stats_counter", "total_visits"):
        op.add_column(
            "stats_counter",
            sa.Column("total_visits", sa.Integer, nullable=False, server_default="0"),
        )


def downgrade() -> None:
    if _has_column("stats_counter", "total_visits"):
        with op.batch_alter_table("stats_counter") as batch_op:
            batch_op.drop_column("total_visits")
