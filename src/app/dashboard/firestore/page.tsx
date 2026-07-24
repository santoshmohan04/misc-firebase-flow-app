
"use client";

import { useState, useMemo } from "react";
import { 
  PlusCircle, 
  MoreHorizontal, 
  Edit, 
  Trash, 
  Sparkles, 
  Loader2, 
  Copy, 
  DatabaseZap, 
  ListTodo, 
  FileText, 
  CheckSquare,
  Pin,
  PinOff
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  SheetFooter,
} from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useCollection, useFirestore, useUser, useMemoFirebase } from "@/firebase";
import { collection, serverTimestamp, doc } from "firebase/firestore";
import { addDocumentNonBlocking, updateDocumentNonBlocking, deleteDocumentNonBlocking } from "@/firebase/non-blocking-updates";
import { summarizeNote } from "@/ai/flows/summarize-note-flow";
import { extractTasks, type ExtractTasksOutput } from "@/ai/flows/extract-tasks-flow";
import { rewriteNote } from "@/ai/flows/rewrite-note-flow";
import { noteToChecklist, type NoteToChecklistOutput } from "@/ai/flows/note-to-checklist-flow";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type Note = {
  id: string;
  title: string;
  content: string;
  isPinned?: boolean;
  isDeleted?: boolean;
  createdAt: {
    seconds: number;
    nanoseconds: number;
  } | null;
};

export default function FirestorePage() {
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  
  const notesCollectionRef = useMemoFirebase(
    () => (user ? collection(firestore, "users", user.uid, "notes") : null),
    [user, firestore]
  );
  const todosCollectionRef = useMemoFirebase(
    () => (user ? collection(firestore, "users", user.uid, "todos") : null),
    [user, firestore]
  );
  
  const { data: rawNotes, isLoading } = useCollection<Note>(notesCollectionRef);
  
  const notes = useMemo(() => {
    if (!rawNotes) return [];
    return rawNotes
      .filter(n => !n.isDeleted)
      .sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;
        return (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
      });
  }, [rawNotes]);

  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [noteForm, setNoteForm] = useState({ title: "", content: "" });

  const [isSummaryDialogOpen, setIsSummaryDialogOpen] = useState(false);
  const [summary, setSummary] = useState("");
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [summarizedNoteTitle, setSummarizedNoteTitle] = useState("");

  const [isTasksDialogOpen, setIsTasksDialogOpen] = useState(false);
  const [extractedTasksData, setExtractedTasksData] = useState<ExtractTasksOutput | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [activeNoteTitle, setActiveNoteTitle] = useState("");

  const [isRewriteDialogOpen, setIsRewriteDialogOpen] = useState(false);
  const [rewrittenText, setRewrittenText] = useState("");
  const [isRewriting, setIsRewriting] = useState(false);
  const [rewritingNoteTitle, setRewritingNoteTitle] = useState("");

  const [isChecklistDialogOpen, setIsChecklistDialogOpen] = useState(false);
  const [checklistData, setChecklistData] = useState<NoteToChecklistOutput | null>(null);
  const [isConvertingChecklist, setIsConvertingChecklist] = useState(false);
  const [checklistNoteTitle, setChecklistNoteTitle] = useState("");

  const handleAddNoteClick = () => {
    setEditingNote(null);
    setNoteForm({ title: "", content: "" });
    setIsSheetOpen(true);
  };

  const handleEditNoteClick = (note: Note) => {
    setEditingNote(note);
    setNoteForm({ title: note.title, content: note.content });
    setIsSheetOpen(true);
  };

  const handleSoftDeleteNote = (note: Note) => {
    if (!notesCollectionRef) return;
    const noteDocRef = doc(notesCollectionRef, note.id);
    updateDocumentNonBlocking(noteDocRef, { 
      isDeleted: true,
      deletedAt: serverTimestamp() 
    });
    toast({
      title: "Moved to Trash",
      description: `"${note.title}" has been moved to the trash.`,
    });
  };

  const handleTogglePinNote = (note: Note) => {
    if (!notesCollectionRef) return;
    const noteDocRef = doc(notesCollectionRef, note.id);
    updateDocumentNonBlocking(noteDocRef, { isPinned: !note.isPinned });
  };

  const handleSaveNote = () => {
    if (!notesCollectionRef || !noteForm.title || !noteForm.content) return;

    if (editingNote) {
      const noteDocRef = doc(notesCollectionRef, editingNote.id);
      updateDocumentNonBlocking(noteDocRef, {
        title: noteForm.title,
        content: noteForm.content,
      });
    } else {
      const newNote = {
        title: noteForm.title,
        content: noteForm.content,
        isPinned: false,
        isDeleted: false,
        createdAt: serverTimestamp(),
      };
      addDocumentNonBlocking(notesCollectionRef, newNote);
    }

    setIsSheetOpen(false);
    setEditingNote(null);
    setNoteForm({ title: "", content: "" });
  };

  const handleSummarizeNote = async (note: Note) => {
    setIsSummarizing(true);
    setSummarizedNoteTitle(note.title);
    try {
      const result = await summarizeNote({ title: note.title, content: note.content });
      setSummary(result.summary);
      setIsSummaryDialogOpen(true);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Summarization Failed",
        description: error.message || "Failed to generate AI summary.",
      });
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleExtractTasksAction = async (note: Note) => {
    setIsExtracting(true);
    setActiveNoteTitle(note.title);
    try {
      const result = await extractTasks({ title: note.title, content: note.content });
      setExtractedTasksData(result);
      setIsTasksDialogOpen(true);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Extraction Failed",
        description: error.message || "Failed to extract tasks.",
      });
    } finally {
      setIsExtracting(false);
    }
  };

  const handleRewriteNoteAction = async (note: Note) => {
    setIsRewriting(true);
    setRewritingNoteTitle(note.title);
    try {
      const result = await rewriteNote({ title: note.title, content: note.content });
      setRewrittenText(result.rewrittenContent);
      setIsRewriteDialogOpen(true);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Rewrite Failed",
        description: error.message || "Failed to generate professional rewrite.",
      });
    } finally {
      setIsRewriting(false);
    }
  };

  const handleConvertToChecklistAction = async (note: Note) => {
    setIsConvertingChecklist(true);
    setChecklistNoteTitle(note.title);
    try {
      const result = await noteToChecklist({ title: note.title, content: note.content });
      setChecklistData(result);
      setIsChecklistDialogOpen(true);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Checklist Conversion Failed",
        description: error.message || "Failed to convert note to checklist.",
      });
    } finally {
      setIsConvertingChecklist(false);
    }
  };

  const handleAddChecklistItemToTodos = (label: string) => {
    if (!todosCollectionRef) return;
    addDocumentNonBlocking(todosCollectionRef, {
      task: label,
      completed: false,
      isDeleted: false,
      isPinned: false,
      createdAt: serverTimestamp(),
    });
    toast({
      title: "Task Added",
      description: `"${label}" has been added to your to-do list.`,
    });
  };

  const handleAddExtractedTodo = (task: any) => {
    if (!todosCollectionRef) return;
    
    const taskContent = task.description 
      ? `${task.title}: ${task.description}${task.dueSuggestion ? ` (Due: ${task.dueSuggestion})` : ''}`
      : `${task.title}${task.dueSuggestion ? ` (Due: ${task.dueSuggestion})` : ''}`;

    addDocumentNonBlocking(todosCollectionRef, {
      task: taskContent,
      completed: false,
      isDeleted: false,
      isPinned: false,
      createdAt: serverTimestamp(),
    });

    toast({
      title: "Task Added",
      description: `"${task.title}" has been added to your to-do list.`,
    });
  };

  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied!",
      description: "Text copied to clipboard.",
    });
  };

  const handleSeedData = () => {
    if (!notesCollectionRef) return;
    const samples = [
      {
        title: "Q4 Strategy Meeting",
        content: "Meeting held on 2023-11-15. Discussion points: Expanding into the European market, increasing marketing budget by 20%, and hiring 3 new developers. Action items: Jane to finalize budget by Friday, Mark to reach out to local partners.",
        isPinned: false,
        isDeleted: false,
        createdAt: serverTimestamp(),
      },
      {
        title: "Healthy Habits",
        content: "Drink 2 liters of water daily. Walk at least 10,000 steps. Meditate for 10 minutes before bed. Avoid screens 1 hour before sleeping.",
        isPinned: true,
        isDeleted: false,
        createdAt: serverTimestamp(),
      }
    ];
    samples.forEach(sample => addDocumentNonBlocking(notesCollectionRef, sample));
    toast({
      title: "Sample Data Seeded",
      description: "Sample notes have been added to your collection.",
    });
  };

  const formatDate = (timestamp: Note['createdAt']) => {
    if (!timestamp) return "Just now";
    const date = new Date(timestamp.seconds * 1000);
    return date.toLocaleDateString();
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-destructive text-destructive-foreground';
      case 'medium': return 'bg-orange-500 text-white';
      case 'low': return 'bg-blue-500 text-white';
      default: return 'bg-muted';
    }
  };

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold md:text-2xl">Note Intelligence</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="gap-1" onClick={handleSeedData}>
            <DatabaseZap className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Seed Samples</span>
          </Button>
          <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
            <SheetTrigger asChild>
              <Button size="sm" className="gap-1" onClick={handleAddNoteClick}>
                <PlusCircle className="h-3.5 w-3.5" />
                <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                  Add Note
                </span>
              </Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>{editingNote ? "Edit Note" : "Add a New Note"}</SheetTitle>
                <SheetDescription>
                  {editingNote ? "Update the details of your note." : "Create a new note to store in your Firestore database."}
                </SheetDescription>
              </SheetHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="title" className="text-right">
                    Title
                  </Label>
                  <Input
                    id="title"
                    value={noteForm.title}
                    onChange={(e) => setNoteForm({...noteForm, title: e.target.value})}
                    className="col-span-3"
                  />
                </div>
                <div className="grid grid-cols-4 items-start gap-4">
                  <Label htmlFor="content" className="text-right pt-2">
                    Content
                  </Label>
                  <Textarea
                    id="content"
                    value={noteForm.content}
                    onChange={(e) => setNoteForm({...noteForm, content: e.target.value})}
                    className="col-span-3"
                    rows={5}
                  />
                </div>
              </div>
              <SheetFooter>
                  <Button variant="outline" onClick={() => setIsSheetOpen(false)}>Cancel</Button>
                  <Button type="submit" onClick={handleSaveNote}>
                    Save note
                  </Button>
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Notes Library</CardTitle>
          <CardDescription>
            Manage your knowledge base. Pinned notes appear first.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading && <p>Loading notes...</p>}
          {!isLoading && notes.length === 0 && (
            <div className="text-center text-muted-foreground py-12 border-2 border-dashed rounded-lg">
                <FileText className="mx-auto h-12 w-12 opacity-10" />
                <p className="mt-4">No active notes found.</p>
            </div>
          )}
          {!isLoading && notes.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px]"></TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Content Preview</TableHead>
                  <TableHead className="hidden md:table-cell">Date</TableHead>
                  <TableHead className="w-[80px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {notes.map((note) => (
                  <TableRow key={note.id} className={cn(note.isPinned && "bg-primary/5 hover:bg-primary/10")}>
                    <TableCell>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className={cn("h-8 w-8", note.isPinned ? "text-primary" : "text-muted-foreground/30")}
                        onClick={() => handleTogglePinNote(note)}
                      >
                        {note.isPinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                      </Button>
                    </TableCell>
                    <TableCell className="font-semibold">
                      {note.title}
                      {note.isPinned && <Badge variant="secondary" className="ml-2 text-[10px]">Pinned</Badge>}
                    </TableCell>
                    <TableCell className="max-w-[300px] truncate text-muted-foreground">{note.content}</TableCell>
                    <TableCell className="hidden md:table-cell text-xs">{formatDate(note.createdAt)}</TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button size="icon" variant="ghost" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleSummarizeNote(note)}>
                            <Sparkles className="mr-2 h-4 w-4 text-primary" /> Summarize AI
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleExtractTasksAction(note)}>
                            <ListTodo className="mr-2 h-4 w-4 text-accent" /> Extract Tasks AI
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleRewriteNoteAction(note)}>
                            <FileText className="mr-2 h-4 w-4 text-primary" /> Professional Rewrite
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleEditNoteClick(note)}>
                            <Edit className="mr-2 h-4 w-4" /> Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleSoftDeleteNote(note)} className="text-destructive">
                            <Trash className="mr-2 h-4 w-4" /> Move to Trash
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={isSummaryDialogOpen} onOpenChange={setIsSummaryDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" /> Note Summary
            </DialogTitle>
            <DialogDescription>AI-generated overview.</DialogDescription>
          </DialogHeader>
          <div className="py-4 italic bg-muted p-4 rounded-md text-sm leading-relaxed">
            {summary}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => handleCopyText(summary)}>Copy</Button>
            <Button onClick={() => setIsSummaryDialogOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isTasksDialogOpen} onOpenChange={setIsTasksDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Actionable Tasks Found</DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh] py-4 pr-4">
            <div className="space-y-4">
              {extractedTasksData?.tasks.map((task, idx) => (
                <div key={idx} className="p-4 rounded-lg border bg-muted/50 flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{task.title}</span>
                      <Badge className={getPriorityColor(task.priority)}>{task.priority}</Badge>
                    </div>
                    {task.description && <p className="text-xs text-muted-foreground">{task.description}</p>}
                  </div>
                  <Button size="sm" onClick={() => handleAddExtractedTodo(task)}>Add</Button>
                </div>
              ))}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  );
}
