from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("blog_engine", "0005_generated_blog_draft"),
    ]

    operations = [
        migrations.CreateModel(
            name="NewsletterSubscriber",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("email", models.EmailField(max_length=254, unique=True)),
                ("topics", models.JSONField(blank=True, default=list)),
                ("source", models.CharField(blank=True, default="", help_text="page the form was on", max_length=120)),
                ("token", models.CharField(max_length=64, unique=True)),
                ("consent_text", models.CharField(max_length=300)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("confirmation_sent_at", models.DateTimeField(blank=True, null=True)),
                ("confirmed_at", models.DateTimeField(blank=True, null=True)),
                ("unsubscribed_at", models.DateTimeField(blank=True, null=True)),
            ],
            options={"ordering": ["-created_at"]},
        ),
    ]
