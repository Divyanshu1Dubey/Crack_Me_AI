"""POST /api/auth/account/delete/ {"confirm": "DELETE"}: the signed-in student deletes their account
(accounts/account_deletion.py: personal data deleted, payment records kept on an anonymised account)."""
import logging

from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .account_deletion import AccountDeletionRefused, delete_account

logger = logging.getLogger(__name__)

CONFIRM_WORD = 'DELETE'


class AccountDeleteView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if str(request.data.get('confirm') or '').strip() != CONFIRM_WORD:
            return Response({'error': f'Type {CONFIRM_WORD} to confirm.', 'code': 'confirmation_required'},
                            status=status.HTTP_400_BAD_REQUEST)
        user_id = request.user.pk
        try:
            counts = delete_account(request.user)
        except AccountDeletionRefused as exc:
            return Response({'error': str(exc), 'code': 'account_protected'}, status=status.HTTP_403_FORBIDDEN)
        # Ids and counts only: no personal data in logs.
        logger.info('Account %s deleted by its owner (%s rows of personal data)', user_id, sum(counts.values()))
        return Response({'deleted': True})
