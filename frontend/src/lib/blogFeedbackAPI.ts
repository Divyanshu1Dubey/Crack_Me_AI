/**
 * "Was this article helpful?" (backend blog_engine/editorial_views.py BlogFeedbackCreateView):
 *
 *   POST /api/blog/feedback/  {slug, helpful, reason?, comment?, website (honeypot: empty)}  -> 201 {ok: true}
 *
 * Anonymous: the backend stores no account, IP address or e-mail with the answer.
 */
import api from './api';

export interface ArticleFeedback {
    slug: string;
    helpful: boolean;
    reason?: string;
    comment?: string;
    website: string;
}

export async function sendArticleFeedback(body: ArticleFeedback): Promise<void> {
    await api.post('/blog/feedback/', {
        slug: body.slug,
        helpful: body.helpful,
        ...(body.reason ? { reason: body.reason } : {}),
        ...(body.comment?.trim() ? { comment: body.comment.trim() } : {}),
        website: body.website,
    });
}
