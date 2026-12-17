import mongoose from "mongoose";
import Note from "../models/Note.model.js";
import NoteActivityModel from "../models/NoteActivity.model.js";

const AUTHOR_FIELDS = "name avatar";

const toClientActivity = (a) => ({
  id: a._id.toString(),
  noteId: a.note.toString(),
  type: a.type,
  text: a.text,
  action: a.action,
  meta: a.meta,
  editedAt: a.editedAt ?? null,
  createdAt: a.createdAt,
  author: a.author
    ? { id: a.author._id.toString(), name: a.author.name, avatar: a.author.avatar }
    : null,
  ...(a.type === "comment" && {
    reactions: (a.reactions ?? []).map((r) => ({
      emoji: r.emoji,
      userIds: r.users.map(String),
    })),
  }),
...(a.type === "comment" && {
  parentId: a.parentId ? a.parentId.toString() : null,
  reactions: (a.reactions ?? []).map((r) => ({
    emoji: r.emoji,
    userIds: r.users.map(String),
  })),
}),
});

const findBoardNote = async (boardId, noteId) => {
  if (!mongoose.isValidObjectId(noteId)) return null;
  return Note.findOne({ _id: noteId, board: boardId });
};

const validateText = (text) => {
  if (typeof text !== "string") return null;
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 2000) return null;
  return trimmed;
};

export const getNoteActivity = async (req, res) => {
  const note = await findBoardNote(req.params.boardId, req.params.noteId);
  if (!note) return res.status(404).json({ message: "Note not found" });

  const limit = Math.min(Number(req.query.limit) || 30, 100);
  const filter = { note: note._id };
  if (req.query.before) {
    const before = new Date(req.query.before);
    if (!isNaN(before)) filter.createdAt = { $lt: before };
  }

  const items = await NoteActivityModel.find(filter)
    .sort({ createdAt: -1 })
    .limit(limit + 1)
    .populate("author", AUTHOR_FIELDS);

  res.json({
    items: items.slice(0, limit).map(toClientActivity),
    hasMore: items.length > limit,
  });
};

export const createComment = async (req, res) => {
  const note = await findBoardNote(req.params.boardId, req.params.noteId);
  if (!note) return res.status(404).json({ message: "Note not found" });

  const text = validateText(req.body.text);
  if (!text) return res.status(400).json({ message: "Comment text is required" });

  let parentId = null;
  const { parentId: rawParentId } = req.body;
  if (rawParentId) {
    if (!mongoose.isValidObjectId(rawParentId))
      return res.status(400).json({ message: "Invalid parent comment" });

    const parent = await NoteActivityModel.findOne({
      _id: rawParentId,
      note: note._id,
      type: "comment",
    });
    if (!parent) return res.status(400).json({ message: "Invalid parent comment" });
    if (parent.author.equals(req.user._id))
      return res.status(400).json({ message: "Cannot reply to your own comment" });

    parentId = parent.parentId ?? parent._id;
  }

  const comment = await NoteActivityModel.create({
    board: note.board,
    note: note._id,
    author: req.user._id,
    type: "comment",
    text,
    parentId,
  });
  await comment.populate("author", AUTHOR_FIELDS);

  res.status(201).json(toClientActivity(comment));
};

export const updateComment = async (req, res) => {
  const note = await findBoardNote(req.params.boardId, req.params.noteId);
  if (!note) return res.status(404).json({ message: "Note not found" });

  const text = validateText(req.body.text);
  if (!text) return res.status(400).json({ message: "Comment text is required (max 2000 chars)" });

  if (!mongoose.isValidObjectId(req.params.commentId))
    return res.status(404).json({ message: "Comment not found" });

  const comment = await NoteActivityModel.findOne({
    _id: req.params.commentId,
    note: note._id,
    type: "comment",
  });
  if (!comment) return res.status(404).json({ message: "Comment not found" });
  if (!comment.author.equals(req.user._id))
    return res.status(403).json({ message: "You can edit only your own comments" });

  comment.text = text;
  comment.editedAt = new Date();
  await comment.save();
  await comment.populate("author", AUTHOR_FIELDS);

  res.json(toClientActivity(comment));
};

export const deleteComment = async (req, res) => {
  const note = await findBoardNote(req.params.boardId, req.params.noteId);
  if (!note) return res.status(404).json({ message: "Note not found" });

  if (!mongoose.isValidObjectId(req.params.commentId))
    return res.status(404).json({ message: "Comment not found" });

  const comment = await NoteActivityModel.findOne({
    _id: req.params.commentId,
    note: note._id,
    type: "comment",
  });
  if (!comment) return res.status(404).json({ message: "Comment not found" });
  if (!comment.author.equals(req.user._id))
    return res.status(403).json({ message: "You can delete only your own comments" });

  const result = await NoteActivityModel.deleteMany({
    note: note._id,
    type: "comment",
    $or: [{ _id: comment._id }, { parentId: comment._id }],
  });
  res.json({ deletedCount: result.deletedCount });
};

const EMOJI_RE = /^(\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3)/u;

const isSingleEmoji = (value) => {
  if (typeof value !== "string" || value.length === 0 || value.length > 32) return false;
  const segments = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(value)];
  return segments.length === 1 && EMOJI_RE.test(value);
};

export const toggleCommentReaction = async (req, res) => {
  const note = await findBoardNote(req.params.boardId, req.params.noteId);
  if (!note) return res.status(404).json({ message: "Note not found" });

  const { commentId } = req.params;
  if (!mongoose.isValidObjectId(commentId))
    return res.status(404).json({ message: "Comment not found" });

  const { emoji } = req.body;
  if (!isSingleEmoji(emoji)) {
    return res.status(400).json({ message: "Invalid emoji" });
  }

  const comment = await NoteActivityModel.findOne({
    _id: commentId,
    note: note._id,
    type: "comment",
  });
  if (!comment) return res.status(404).json({ message: "Comment not found" });

  const userId = req.user._id;
  const reaction = comment.reactions.find((r) => r.emoji === emoji);
  let added;

  if (!reaction) {
    if (comment.reactions.length >= 20)
      return res.status(400).json({ message: "Too many different reactions" });
    comment.reactions.push({ emoji, users: [userId] });
    added = true;
  } else if (reaction.users.some((u) => u.equals(userId))) {
    reaction.users.pull(userId);
    if (reaction.users.length === 0) comment.reactions.pull(reaction._id);
    added = false;
  } else {
    reaction.users.push(userId);
    added = true;
  }

  await comment.save();

  await NoteActivityModel.create({
    board: note.board,
    note: note._id,
    author: userId,
    type: "activity",
    action: added ? "reacted" : "react_removed",
    meta: { emoji, commentId: comment._id },
  });
  
  await comment.populate("author", AUTHOR_FIELDS);

  res.json(toClientActivity(comment));
};