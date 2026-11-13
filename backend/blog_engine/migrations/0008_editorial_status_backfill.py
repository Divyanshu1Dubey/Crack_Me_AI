"""Existing posts get the editorial status that matches their publish state and an article type.

A live post becomes 'published', any other post 'draft' (models.synced_status); the article type comes from the
category / subcategory / slug (editorial_options.infer_article_type). No post gets a medical review: none has had
one recorded. Reverse: nothing to undo (the columns are dropped by 0007's reverse).
"""
from django.db import migrations

from blog_engine.editorial_options import infer_article_type


def backfill(apps, schema_editor):
    BlogPost = apps.get_model("blog_engine", "BlogPost")
    posts = list(BlogPost.objects.only("id", "slug", "category", "subcategory", "is_published"))
    for post in posts:
        post.editorial_status = "published" if post.is_published else "draft"
        post.article_type = infer_article_type(post.category, post.subcategory, post.slug)
    BlogPost.objects.bulk_update(posts, ["editorial_status", "article_type"], batch_size=200)


class Migration(migrations.Migration):

    dependencies = [
        ("blog_engine", "0007_editorial_workflow"),
    ]

    operations = [
        migrations.RunPython(backfill, migrations.RunPython.noop),
    ]
