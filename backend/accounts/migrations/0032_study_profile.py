from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0031_coupons"),
    ]

    operations = [
        migrations.AddField(
            model_name="customuser",
            name="education_status",
            field=models.CharField(blank=True, choices=[
                ("mbbs_student", "MBBS student"), ("intern", "Intern"), ("graduate", "MBBS graduate"),
                ("practising", "Practising doctor"), ("pg_resident", "PG resident"), ("other", "Other")],
                default="", max_length=20),
        ),
        migrations.AddField(
            model_name="customuser",
            name="graduation_year",
            field=models.PositiveSmallIntegerField(blank=True, help_text="year of MBBS completion (expected)", null=True),
        ),
        migrations.AddField(
            model_name="customuser",
            name="state",
            field=models.CharField(blank=True, default="", max_length=60),
        ),
        migrations.AddField(
            model_name="customuser",
            name="exam_attempt",
            field=models.PositiveSmallIntegerField(blank=True, help_text="which attempt at the target exam", null=True),
        ),
        migrations.AddField(
            model_name="customuser",
            name="daily_study_hours",
            field=models.FloatField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="customuser",
            name="preferred_subjects",
            field=models.JSONField(blank=True, default=list),
        ),
        migrations.AddField(
            model_name="customuser",
            name="bio",
            field=models.CharField(blank=True, default="", max_length=280),
        ),
    ]
