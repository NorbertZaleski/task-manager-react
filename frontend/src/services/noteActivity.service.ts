import api from "./api";
import type { CommentItem, NoteActivityItem } from "../types/types";

const base = (boardId: string, noteId: string) => `/boards/${boardId}/notes/${noteId}`;

export const noteActivityService = {
  
  list: (boardId: string, noteId: string, before?: string) =>
    api
      .get<{ items: NoteActivityItem[]; hasMore: boolean }>(`${base(boardId, noteId)}/activity`, {
        params: before ? { before } : undefined,
      })
      .then((r) => r.data),

  createComment(boardId: string, noteId: string, text: string, parentId?: string) {
    return api
      .post(`/boards/${boardId}/notes/${noteId}/comments`, { text, parentId })
      .then((r) => r.data);
  },

  updateComment: (boardId: string, noteId: string, commentId: string, text: string) =>
    api
      .patch<CommentItem>(`${base(boardId, noteId)}/comments/${commentId}`, { text })
      .then((r) => r.data),

  deleteComment: (boardId: string, noteId: string, commentId: string) =>
    api.delete(`${base(boardId, noteId)}/comments/${commentId}`),

  toggleReaction: (boardId: string, noteId: string, commentId: string, emoji: string) =>
    api
      .put<CommentItem>(`${base(boardId, noteId)}/comments/${commentId}/reactions`, { emoji })
      .then((r) => r.data),
};