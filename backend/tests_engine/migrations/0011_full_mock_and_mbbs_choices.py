"""Choices only, no schema change (choices are not a database attribute): the
full-length mock test type ('full_mock', a mock in an exam's official pattern,
questions.exam_catalog) and the MBBS exam (its tests practise from the NEET PG
bank). Lets ?test_type=full_mock / ?exam_type=mbbs filter the test list."""
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("tests_engine", "0010_attempt_rescoring"),
    ]

    operations = [
        migrations.AlterField(
            model_name="test",
            name="exam_type",
            field=models.CharField(
                choices=[
                    ("cms", "UPSC CMS"),
                    ("neet_pg", "NEET PG"),
                    ("ini_cet", "INI-CET"),
                    ("usmle", "USMLE"),
                    ("fmge", "FMGE"),
                    ("mbbs", "MBBS"),
                ],
                default="cms",
                max_length=20,
            ),
        ),
        migrations.AlterField(
            model_name="test",
            name="test_type",
            field=models.CharField(
                choices=[
                    ("subject", "Subject-wise Test"),
                    ("topic", "Topic-wise Micro Test"),
                    ("mixed", "Mixed Practice Test"),
                    ("paper1", "Full Paper 1 Mock"),
                    ("paper2", "Full Paper 2 Mock"),
                    ("daily", "Daily Quick Test"),
                    ("pyq_year", "Previous Year Paper"),
                    ("weak", "Weak Topic Test"),
                    ("adaptive", "AI Adaptive Test"),
                    ("full_mock", "Full-length Mock"),
                ],
                max_length=20,
            ),
        ),
    ]
