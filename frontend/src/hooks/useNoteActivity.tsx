import { useCallback, useEffect, useState } from "react";
import { noteActivityService } from "../services/noteActivity.service";
import type { NoteActivityItem } from "../types/types";

export function useNoteActivity(boardId: string, noteId: string, onCommentsChange?: (noteId: string, delta: number) => void) {
  const [items, setItems] = useState<NoteActivityItem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!boardId || !noteId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    if (reloadKey === 0) setLoading(true);
    noteActivityService
      .list(boardId, noteId)
      .then((res) => {
        if (cancelled) return;
        setItems(res.items);
        setHasMore(res.hasMore);
        setError(null);
      })
      .catch(() => !cancelled && setError("Failed to load activity"))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [boardId, noteId, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  const loadMore = async () => {
    const last = items[items.length - 1];
    if (!last) return;
    const res = await noteActivityService.list(boardId, noteId, last.createdAt);
    setItems((prev) => [...prev, ...res.items]);
    setHasMore(res.hasMore);
  };

  const addComment = async (text: string, parentId?: string) => {
    const created = await noteActivityService.createComment(boardId, noteId, text, parentId);
    setItems((prev) => [created, ...prev]);
    onCommentsChange?.(noteId, +1);
  };

  const editComment = async (commentId: string, text: string) => {
    const updated = await noteActivityService.updateComment(boardId, noteId, commentId, text);
    setItems((prev) => prev.map((i) => (i.id === commentId ? updated : i)));
  };

  const removeComment = async (commentId: string) => {
    await noteActivityService.deleteComment(boardId, noteId, commentId);
    setItems((prev) => prev.filter((i) => i.id !== commentId));
    onCommentsChange?.(noteId, -1);
  };

  const toggleReaction = async (commentId: string, emoji: string) => {
    try {
      const updated = await noteActivityService.toggleReaction(boardId, noteId, commentId, emoji);
      setItems((prev) => prev.map((i) => (i.id === commentId ? updated : i)));
      setError(null);
      reload();
    } catch {
      setError("Failed to update reaction");
    }
  };

  return { items, hasMore, loading, error, reload, loadMore, addComment, editComment, removeComment, toggleReaction };
}