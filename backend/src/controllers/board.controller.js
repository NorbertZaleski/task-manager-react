import Board from "../models/Board.model.js";
import Label from "../models/Label.model.js";
import Note from "../models/Note.model.js";
import Column from "../models/Column.model.js";
import mongoose from "mongoose";
import { parseBackground } from "../utils/parseBackground.js";
import BoardMember from "../models/BoardMember.model.js";
import NoteActivityModel from "../models/NoteActivity.model.js";

const toClientBoard = ({ _id, __v, permissions, ...rest }) => ({ id: _id.toString(), ...rest });

export const toClientColumn = ({ _id, __v, board, ...rest }) => ({ id: _id.toString(), ...rest });

export const toClientLabel = ({ _id, __v, board, ...rest }) => ({ id: _id.toString(), ...rest });

export const toClientNote = ({ _id, __v, board, column, labels = [], assignees = [], dueDate, completed = false, attachments= [], checklists= [], ...rest }) => ({
    id: _id.toString(),
    columnId: column?.toString() ?? null,
    labelIds: labels.map((l) => (l._id ?? l).toString()),
    assigneeIds: assignees.map((a) => (a._id ?? a).toString()),
    dueDate: dueDate ? new Date(dueDate).toISOString() : null,
    completed: Boolean(completed),
    attachments: attachments.map((a) => ({
        id: a._id.toString(),
        originalName: a.originalName,
        mimeType: a.mimeType,
        size: a.size,
        uploadedBy: a.uploadedBy ? a.uploadedBy.toString() : undefined,
        createdAt: a.createdAt ? new Date(a.createdAt).toISOString() : undefined,
    })),
    checklists: checklists.map((c) => ({
        id: c._id.toString(),
        title: c.title,
        items: (c.items ?? []).map((i) => ({
            id: i._id.toString(),
            text: i.text,
            done: !!i.done,
            assignees: (i.assignees ?? []).map((a) => (a._id ?? a).toString()),
            dueDate: i.dueDate ? new Date(i.dueDate).toISOString() : null,
        })),
    })),
    ...rest,
});

const toClientMember = (m) => ({
    id: m.user._id.toString(),
    name: m.user.name,
    email: m.user.email,
    avatar: m.user.avatar ?? null,
    role: m.role,
});

export async function withCommentsCount(notes) {
    if (!notes.length) return [];
    const counts = await NoteActivityModel.aggregate([
        { $match: { note: { $in: notes.map((n) => n._id) }, type: "comment" } },
        { $group: { _id: "$note", count: { $sum: 1 } } },
    ]);
    const map = new Map(counts.map((c) => [String(c._id), c.count]));
    return notes.map((n) => ({
        ...toClientNote(n),
        commentsCount: map.get(String(n._id)) ?? 0,
    }));
}

export async function getAllBoards(req, res) {
    try {
        const memberships = await BoardMember
            .find({user: req.user._id})
            .select("board")
            .lean();
        
        const boardIds = memberships.map((m) => m.board);

        const boards = await Board
        .find({ _id: { $in: boardIds } })
        .sort({ createdAt: -1 })
        .lean();

        res.status(200).json(boards.map(toClientBoard));
    } catch (error) {
        console.error("Error in getAllBoards controller", error);
        res.status(500).json({message:"Internal server error"});
    }
};

export async function getBoard(req,res) {
    try {
        const board = req.board;
        if (!board) return res.status(404).json({ message: "Board not found" });

        const [columns, notes, members] = await Promise.all([
            Column.find({ board: board._id }).sort({ position: 1, createdAt: 1 }).lean(),
            Note.find({ board: board._id })
                .populate("labels")
                .lean(),
            BoardMember.find({ board: board._id })
                .populate("user", "name email avatar")
                .lean(),
        ]);

        const notesWithCounts = await withCommentsCount(notes);

        res.status(200).json({
            ...toClientBoard(board),
            columns: columns.map(toClientColumn),
            notes: notesWithCounts,
            members: members.filter((m) => m.user).map(toClientMember),
            role: req.membership.role,
            permissions: req.permissions,
        });
    } catch (error) {
        console.error("Error in getBoard controller", error);
        res.status(500).json({message:"Internal server error"});
    }
};

export async function createBoard(req, res) {
    let savedBoard;

    try {
        const user = req.user;
        const { title, background } = req.body;

        if (!title?.trim()) {
            return res.status(400).json({ message: "Title is required" });
        }

        const parsed = parseBackground(background);
        if (!parsed.ok) {
            return res.status(400).json({ message: "Invalid background" });
        }

        savedBoard = await Board.create({
            title: title.trim(),
            ...(parsed.value && { background: parsed.value }),
        });

        const [columns] = await Promise.all([
            Column.insertMany([
                { board: savedBoard._id, title: "To do", position: 0 },
                { board: savedBoard._id, title: "In progress", position: 1 },
                { board: savedBoard._id, title: "Done", position: 2 },
            ]),
            BoardMember.create({ board: savedBoard._id, user: user._id, role: "owner" }),
        ]);

        res.status(201).json({
            id: savedBoard._id.toString(),
            title: savedBoard.title,
            background: {
                type: savedBoard.background.type,
                value: savedBoard.background.value,
            },
            members: [
                {
                    id: user.id,
                    name: user.name,
                    avatar: user.avatar ?? null,
                    role: "owner",
                },
            ],
            columns: columns.map((c) => ({
                id: c._id.toString(),
                title: c.title,
                color: c.color,
            })),
            notes: [],
        });
    } catch (error) {
        if (savedBoard) {
            await Promise.allSettled([
                Board.deleteOne({ _id: savedBoard._id }),
                Column.deleteMany({ board: savedBoard._id }),
                BoardMember.deleteMany({ board: savedBoard._id }),
            ]);
        }
        console.error("Error in createBoard controller", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

export async function updateBoard(req, res) {
    try {
        const { title, background } = req.body;
        const update = {};

        if (title !== undefined) {
            if (typeof title !== "string" || !title.trim()) {
                return res.status(400).json({ message: "Title is required" });
            }
            if (title.trim().length > 40) {
                return res.status(400).json({ message: "Title is too long (max 40 characters)" });
            }
            update.title = title.trim();
        }

        if (background !== undefined) {
            const parsed = parseBackground(background);
            if (!parsed.ok) {
                return res.status(400).json({ message: "Invalid background" });
            }
            update.background = parsed.value;
        }

        if (Object.keys(update).length === 0) {
            return res.status(400).json({ message: "Nothing to update" });
        }

        const updatedBoard = await Board.findByIdAndUpdate(
            req.board._id,
            { $set: update },
            { new: true, runValidators: true }
        );

        if (!updatedBoard) return res.status(404).json({ message: "Board not found" });

        res.status(200).json({ message: "Board updated", board: toClientBoard(updatedBoard.toObject()) });
    } catch (error) {
        console.error("Error in updateBoard controller", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

export async function deleteBoard(req, res){
    try {

        const boardId = req.board._id;

        await Promise.all([
            Note.deleteMany({ board: boardId }),
            Label.deleteMany({ board: boardId }),
            Column.deleteMany({ board: boardId }),
            BoardMember.deleteMany({ board: boardId }),
        ]);
        await Board.deleteOne({ _id: boardId });

        res.status(200).json({ message: "Board deleted", board: toClientBoard(req.board) });
    } catch (error) {
        console.error("Error in deleteBoard controller", error);
        res.status(500).json({message:"Internal server error"});
    }
};