/**
 * "Was this article helpful?" and "Was this tool helpful?" (backend blog_engine/editorial_views.py
 * BlogFeedbackCreateView, ToolFeedbackCreateView):
 *
 *   POST /api/blog/feedback/       {slug, helpful, reason?, comment?, website (honeypot: empty)}  -> 201 {ok: true}
 *   POST /api/blog/tool-feedback/  {tool, helpful, reason?, comment?, website}                      -> 201 {ok: true}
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

const answer = (body: ArticleFeedback) => ({
    helpful: body.helpful,
    ...(body.reason ? { reason: body.reason } : {}),
    ...(body.comment?.trim() ? { comment: body.comment.trim() } : {}),
    website: body.website,
});

export async function sendArticleFeedback(body: ArticleFeedback): Promise<void> {
    await api.post('/blog/feedback/', { slug: body.slug, ...answer(body) });
}

/** The same answer about a /tools page; `slug` is the tool's slug. */
export async function sendToolFeedback(body: ArticleFeedback): Promise<void> {
    await api.post('/blog/tool-feedback/', { tool: body.slug, ...answer(body) });
}
