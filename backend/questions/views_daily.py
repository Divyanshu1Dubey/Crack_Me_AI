"""GET /api/questions/daily/: the public "UPSC CMS question of the day" (frontend /daily-question).

One question a day, the same for everyone, chosen only from questions whose answer is UPSC's official key:
active, not dropped, disputed or controversial, a UPSC CMS question with a key A-D, verified by the key audit
(answer_key_status 'verified') with an official-key provenance (key_audit.QuestionAudit.key_provenance), and no
figure (the public page shows text only). The answer is that official key; no AI explanation is returned, so
nothing unreviewed is published. 404 when no question qualifies.
"""
from __future__ import annotations

import hashlib

from django.db.models import F
from django.utils import timezone
from rest_framework import permissions
from rest_framework.response import Response
from rest_framework.views import APIView

from crack_cms.throttling import AnonRateThrottle

from .models import Question


def daily_candidates():
    return (Question.objects
            .filter(is_active=True, is_dropped=False, is_disputed=False, is_controversial=False, exam_type='cms',
                    correct_answer__in=['A', 'B', 'C', 'D'], answer_key_status='verified',
                    key_audit__key_provenance='official_key', key_audit__stored_key=F('correct_answer'))
            .filter(images__isnull=True)
            .distinct()
            .order_by('id'))


def pick_for(day, ids: list[int]) -> int:
    """The question of a given day: a stable hash of the date into the candidate list."""
    digest = hashlib.sha256(f'crackcms-daily-{day.isoformat()}'.encode()).hexdigest()
    return ids[int(digest, 16) % len(ids)]


class DailyQuestionView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AnonRateThrottle]

    def get(self, request):
        ids = list(daily_candidates().values_list('id', flat=True))
        if not ids:
            return Response({'detail': 'No question is available today.'}, status=404)
        today = timezone.localdate()
        question = Question.objects.select_related('subject').get(pk=pick_for(today, ids))
        return Response({
            'date': today.isoformat(),
            'id': question.id,
            'year': question.year,
            'subject': question.subject.name if question.subject_id else '',
            'question': question.question_text,
            'options': {'A': question.option_a, 'B': question.option_b, 'C': question.option_c, 'D': question.option_d},
            'answer': question.correct_answer,
            'answer_source': 'UPSC official answer key',
        })
