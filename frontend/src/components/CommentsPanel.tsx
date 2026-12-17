import { ChevronDown, MessageSquareText, SmilePlus } from "lucide-react";
import EditableText from "./EditableText";
import { useNoteActivity } from "../hooks/useNoteActivity";
import type { ActivityLogItem, CommentItem } from "../types/types";
import Avatar from "./Avatar";
import { Suspense, useEffect, useRef, useState } from "react";
import Button from "./Button";
import { Theme, EmojiStyle } from "emoji-picker-react";
import EmojiPicker from "emoji-picker-react";

type CommentsPanelProps = {
  activity: ReturnType<typeof useNoteActivity>;
  currentUserId: string;
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

const describeActivity = (a: ActivityLogItem) => {
  const m = a.meta ?? {};
  switch (a.action) {
    case "created":
      return `created this note${m.columnTitle ? ` in ${m.columnTitle}` : ""}`;
    case "renamed":
      return `renamed this note from "${m.from}" to "${m.to}"`;
    case "moved":
      return `moved this note from ${m.from} to ${m.to}`;
    case "label_added":
      return `added label ${m.title || m.color}`;
    case "label_removed":
      return `removed label ${m.title || m.color}`;
    case "due_set":
      return `set the due date to ${new Date(m.dueDate).toLocaleDateString()} ${new Date(m.dueDate).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}`;
    case "due_removed":
      return "removed the due date";
    case "due_completed":
      return "marked the due date as complete";
    case "due_reopened":
      return "marked the due date as incomplete";
    case "completed":
      return "marked this note as complete";
    case "reopened":
      return "marked this note as incomplete";
    case "reacted":
      return `reacted ${m.emoji ?? ""} to a comment`;
    case "react_removed":
      return `removed the ${m.emoji ?? ""} reaction from a comment`;
    default:
      return a.action;
  }
};

function CommentRow({
  comment,
  isOwn,
  currentUserId,
  onEdit,
  onDelete,
  onReact,
  onReply,
}: {
  comment: CommentItem;
  isOwn: boolean;
  currentUserId: string;
  onEdit: (text: string) => void;
  onDelete: () => void;
  onReact: (emoji: string) => void;
  onReply: (text: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);
  const [replying, setReplying] = useState(false);
  const mention = `@${comment.author?.name ?? "user"} `;

  const actionBtn =
    "flex items-center gap-1 self-start text-xs opacity-60 hover:opacity-100 cursor-pointer underline";

  const pick = (e: { emoji: string }) => {
    onReact(e.emoji);
    setPickerOpen(false);
  };

  useEffect(() => {
    if (!pickerOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!pickerRef.current?.contains(e.target as Node)) setPickerOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPickerOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [pickerOpen]);

  return (
    <li className="flex flex-col gap-1">
      <div className="flex items-baseline gap-2 text-xs">
        <span><Avatar user={comment.author}/></span>
        <span className="text-base font-semibold">{comment.author?.name ?? "Deleted user"}</span>
        <span className="opacity-60">
          {formatDate(comment.createdAt)}
          {comment.editedAt && " (edited)"}
        </span>
      </div>

      {isOwn ? (
        <EditableText
          value={comment.text}
          onCommit={onEdit}
          editing={editing}
          onEditingChange={setEditing}
          clickToEdit={false}
          multiline
          showActions
          maxLength={2000}
          className="w-full text-sm whitespace-pre-wrap"
          viewClassName="rounded-md px-3 py-2 bg-input"
          editClassName="rounded-md px-3 py-2"
        />
      ) : (
        <p className="rounded-md px-3 py-2 bg-input text-sm whitespace-pre-wrap wrap-break-word">
          {comment.text}
        </p>
      )}

        {(comment.reactions?.length ?? 0) > 0 && (
          <div className="flex flex-wrap gap-1">
            {comment.reactions.map((r) => {
              const mine = r.userIds.includes(currentUserId);
              return (
                <button
                  key={r.emoji}
                  type="button"
                  onClick={() => onReact(r.emoji)}
                  className={`flex items-center gap-1 rounded-full px-1.5 py-1 text-xs cursor-pointer transition-colors hover:bg-(--hover-white-darker) ${
                    mine
                      ? "bg-(--hover-white-darker)/50 text-white"
                      : "bg-input hover:bg-(--hover-white)/50"
                  }`}
                >
                  <span>{r.emoji}</span>
                  <span>{r.userIds.length}</span>
                </button>
              );
            })}
          </div>
        )}

        {!editing && (
          <div className="relative flex gap-2 items-center" ref={pickerRef}>
            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              aria-label="Add reaction"
              aria-expanded={pickerOpen}
              className="opacity-60 hover:opacity-100 cursor-pointer"
            >
              <SmilePlus size={14} className="text-(--text-mute)" />
            </button>

            {!isOwn && (
              <button type="button" onClick={() => setReplying(true)} className={actionBtn}>
                Reply
              </button>
            )}

            {isOwn && (
              <>
                <button type="button" onClick={() => setEditing(true)} className={actionBtn}>
                  Edit
                </button>
                <button type="button" onClick={onDelete} className={actionBtn}>
                  Delete
                </button>
              </>
            )}

            {pickerOpen && (
              <div className="absolute left-0 top-full z-20 mt-1">
                <Suspense fallback={null}>
                  <EmojiPicker
                    theme={Theme.DARK}
                    emojiStyle={EmojiStyle.NATIVE}
                    lazyLoadEmojis
                    previewConfig={{ showPreview: false }}
                    width={300}
                    height={380}
                    style={{ "--epr-emoji-size": "22px" } as React.CSSProperties}
                    onReactionClick={pick}
                    onEmojiClick={pick}
                  />
                </Suspense>
              </div>
            )}
          </div>
        )}

        {replying && (
          <div className="mt-1">
            <EditableText
              value={mention}
              editing
              onEditingChange={setReplying}
              onCommit={(text) => {
                if (text.trim() !== mention.trim()) onReply(text);
              }}
              multiline
              showActions
              maxLength={2000}
              className="w-full text-sm whitespace-pre-wrap"
              viewClassName="rounded-md px-3 py-2 bg-input"
              editClassName="rounded-md px-3 py-2 outline outline-1"
            />
          </div>
        )}
    </li>
  );
}

function CommentsPanel({ activity, currentUserId }: CommentsPanelProps) {
  const { items, hasMore, error, loadMore, addComment, editComment, removeComment, toggleReaction } = activity;
  const [showDetails, setShowDetails] = useState(false);

  const visibleItems = showDetails ? items : items.filter((item) => item.type === "comment");
  const ids = new Set(items.map((i) => i.id));
  const isReply = (i: (typeof items)[number]) =>
    i.type === "comment" && !!i.parentId && ids.has(i.parentId);

  const repliesByParent = new Map<string, CommentItem[]>();
  for (const i of [...items].reverse()) {
    if (i.type === "comment" && isReply(i)) {
      const list = repliesByParent.get(i.parentId!) ?? [];
      list.push(i);
      repliesByParent.set(i.parentId!, list);
    }
  }

  return (
    <div className="flex flex-col w-full min-w-0">
      <div className="flex items-center justify-between gap-4">
        <div className="flex gap-4">
          <MessageSquareText size={18} />
          <span className="text-sm font-semibold">Comments and activity</span>
        </div>

        <Button
          variant="outline"
          onClick={() => setShowDetails((v) => !v)}
          aria-pressed={showDetails}
        >
          {showDetails ? "Hide details" : "Show details"}
        </Button>
      </div>

      <div className="w-full mt-6 mb-4">
        <EditableText
          value=""
          placeholder="Write a comment..."
          onCommit={addComment}
          multiline
          showActions
          maxLength={2000}
          className="w-full text-sm whitespace-pre-wrap"
          viewClassName="rounded-md px-3 py-2 bg-input text-(--text-mute) cursor-pointer hover:bg-black/10 hover:shadow-[inset_0_-2px_0_0_var(--bg-input)]"
          editClassName="rounded-md px-3 py-2 outline outline-1"
        />
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}

      <ul className="flex flex-col gap-4">
        {visibleItems.filter((item) => !isReply(item)).map((item) =>
          item.type === "comment" ? (
            <li key={item.id} className="flex flex-col gap-3">
              <CommentRow
                comment={item}
                isOwn={item.author?.id === currentUserId}
                currentUserId={currentUserId}
                onEdit={(text) => editComment(item.id, text)}
                onDelete={() => removeComment(item.id)}
                onReact={(emoji) => toggleReaction(item.id, emoji)}
                onReply={(text) => addComment(text, item.id)}
              />

              {(repliesByParent.get(item.id) ?? []).length > 0 && (
                <ul className="flex flex-col gap-3 ml-6 pl-3 border-l border-(--border-mute)">
                  {repliesByParent.get(item.id)!.map((reply) => (
                    <li key={reply.id}>
                      <CommentRow
                        comment={reply}
                        isOwn={reply.author?.id === currentUserId}
                        currentUserId={currentUserId}
                        onEdit={(text) => editComment(reply.id, text)}
                        onDelete={() => removeComment(reply.id)}
                        onReact={(emoji) => toggleReaction(reply.id, emoji)}
                        onReply={(text) => addComment(text, reply.id)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ) : (
            <li key={item.id} className="text-xs opacity-70">
              <span className="font-semibold">{item.author?.name ?? "Someone"}</span>{" "}
              {describeActivity(item)}
              <span className="ml-2 opacity-60">{formatDate(item.createdAt)}</span>
            </li>
          )
        )}
      </ul>

      {hasMore && showDetails && (
        <Button
          variant="outline"
          onClick={loadMore}
          iconl={<ChevronDown size={16} />}
          className="w-full mt-4 py-2"
        >
          Show more
        </Button>
      )}

      <div className="h-6 shrink-0" aria-hidden="true" />
    </div>
  );
}

export default CommentsPanel;