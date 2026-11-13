"""Newsletter sign-up with double opt-in (NewsletterSubscriber).

  POST /api/blog/newsletter/subscribe/    {email, topics?, source?, website?}  (website: honeypot, must stay empty)
  POST /api/blog/newsletter/confirm/      {token}
  POST /api/blog/newsletter/unsubscribe/  {token}

Every subscribe answers the same message whether the address is new, pending or already confirmed (no address
enumeration); a confirmation e-mail goes out for a new or pending address at most once per CONFIRM_RESEND_MINUTES.
The e-mailed links open the frontend pages /newsletter/confirm and /newsletter/unsubscribe, which POST here on a
click, so a mail scanner that follows links cannot confirm or unsubscribe anyone. Sending newsletters is not part of
this module.
"""
from __future__ import annotations

import secrets
from datetime import timedelta

from django.conf import settings
from django.core.validators import validate_email
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from accounts.emails import send_mail_in_background

from .models import NewsletterSubscriber

CONSENT_TEXT = 'I agree to receive the CrackCMS newsletter by e-mail. I can unsubscribe at any time.'
CONFIRM_RESEND_MINUTES = 10
TOPICS = {value for value, _label in NewsletterSubscriber.TOPIC_CHOICES}
SENT = {'detail': 'Check your inbox: we have sent a link to confirm your subscription.'}


def _links(token: str) -> tuple[str, str]:
    base = str(getattr(settings, 'FRONTEND_URL', '')).rstrip('/')
    return f'{base}/newsletter/confirm?token={token}', f'{base}/newsletter/unsubscribe?token={token}'


def _send_confirmation(subscriber: NewsletterSubscriber) -> None:
    confirm, unsubscribe = _links(subscriber.token)
    send_mail_in_background(
        subject='Confirm your CrackCMS newsletter subscription',
        message=(
            'Someone (we hope you) asked to receive the CrackCMS newsletter at this address.\n\n'
            f'Confirm your subscription: {confirm}\n\n'
            'If you did not ask for it, ignore this e-mail and nothing will be sent.\n'
            f'Unsubscribe at any time: {unsubscribe}\n'
        ),
        recipient_list=[subscriber.email],
    )
    NewsletterSubscriber.objects.filter(pk=subscriber.pk).update(confirmation_sent_at=timezone.now())


class _NewsletterView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'newsletter'


class NewsletterSubscribeView(_NewsletterView):
    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        if str(data.get('website') or '').strip():
            return Response(SENT)  # a bot filled the hidden field: answer as usual, store nothing
        email = str(data.get('email') or '').strip().lower()[:254]
        try:
            validate_email(email)
        except ValidationError:
            return Response({'detail': 'Enter a valid e-mail address.'}, status=status.HTTP_400_BAD_REQUEST)
        raw_topics = data.get('topics') if isinstance(data.get('topics'), list) else []
        topics = sorted({str(t) for t in raw_topics} & TOPICS) or sorted(TOPICS)
        source = str(data.get('source') or '')[:120]

        now = timezone.now()
        subscriber = NewsletterSubscriber.objects.filter(email=email).first()
        if subscriber is None:
            try:
                with transaction.atomic():
                    subscriber = NewsletterSubscriber.objects.create(
                        email=email, topics=topics, source=source, token=secrets.token_urlsafe(32), consent_text=CONSENT_TEXT)
            except IntegrityError:  # a concurrent sign-up of the same address
                return Response(SENT)
            _send_confirmation(subscriber)
            return Response(SENT)

        if subscriber.unsubscribed_at:  # coming back: a fresh opt-in with a new token
            subscriber.unsubscribed_at = None
            subscriber.confirmed_at = None
            subscriber.token = secrets.token_urlsafe(32)
            subscriber.topics, subscriber.source, subscriber.consent_text = topics, source, CONSENT_TEXT
            subscriber.save(update_fields=['unsubscribed_at', 'confirmed_at', 'token', 'topics', 'source', 'consent_text'])
            _send_confirmation(subscriber)
        elif not subscriber.confirmed_at:
            recent = subscriber.confirmation_sent_at and now - subscriber.confirmation_sent_at < timedelta(minutes=CONFIRM_RESEND_MINUTES)
            if not recent:
                _send_confirmation(subscriber)
        return Response(SENT)


def _by_token(data) -> NewsletterSubscriber | None:
    token = str((data or {}).get('token') or '').strip() if isinstance(data, dict) else ''
    if not token or len(token) > 64:
        return None
    return NewsletterSubscriber.objects.filter(token=token).first()


class NewsletterConfirmView(_NewsletterView):
    def post(self, request):
        subscriber = _by_token(request.data)
        if subscriber is None or subscriber.unsubscribed_at:
            return Response({'detail': 'This confirmation link is not valid any more.'}, status=status.HTTP_404_NOT_FOUND)
        if not subscriber.confirmed_at:
            subscriber.confirmed_at = timezone.now()
            subscriber.save(update_fields=['confirmed_at'])
        return Response({'detail': 'Your subscription is confirmed. Thank you!'})


class NewsletterUnsubscribeView(_NewsletterView):
    def post(self, request):
        subscriber = _by_token(request.data)
        if subscriber is None:
            return Response({'detail': 'This link is not valid any more.'}, status=status.HTTP_404_NOT_FOUND)
        if not subscriber.unsubscribed_at:
            subscriber.unsubscribed_at = timezone.now()
            subscriber.save(update_fields=['unsubscribed_at'])
        return Response({'detail': 'You are unsubscribed. We will not e-mail you again.'})
