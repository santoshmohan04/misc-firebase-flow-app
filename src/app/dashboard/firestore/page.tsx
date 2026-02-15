"use client";

import { useState } from "react";
import { PlusCircle, MoreHorizontal, Edit, Trash, Sparkles, Loader2, Copy, DatabaseZap, ListTodo, FileText, CheckSquare } from "lucide-react";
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

type Note = {
  id: string;
  title: string;
  content: string;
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
  const { data: notes, isLoading } = useCollection<Note>(notesCollectionRef);
  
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

  const handleDeleteNote = (noteId: string) => {
    if (!notesCollectionRef) return;
    const noteDocRef = doc(notesCollectionRef, noteId);
    deleteDocumentNonBlocking(noteDocRef);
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
      createdAt: serverTimestamp(),
    });
    toast({
      title: "Task Added",
      description: `"${label}" has been added to your to-do list.`,
    });
  };

  const handleAddAllToChecklist = () => {
    if (!todosCollectionRef || !checklistData) return;
    checklistData.items.forEach(item => {
      addDocumentNonBlocking(todosCollectionRef, {
        task: item.label,
        completed: false,
        createdAt: serverTimestamp(),
      });
    });
    setIsChecklistDialogOpen(false);
    toast({
      title: "All Tasks Added",
      description: `All items from "${checklistData.title}" have been added to your to-do list.`,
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
        createdAt: serverTimestamp(),
      },
      {
        title: "Healthy Habits",
        content: "Drink 2 liters of water daily. Walk at least 10,000 steps. Meditate for 10 minutes before bed. Avoid screens 1 hour before sleeping.",
        createdAt: serverTimestamp(),
      },
      {
        title: "Project Alpha Launch",
        content: "Release date set for Jan 15th. We need to complete the security audit, finalize the documentation, and run the final load tests. Critical path: Security audit completion.",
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
        <h1 className="text-lg font-semibold md:text-2xl">Firestore Data</h1>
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
          <CardTitle>Notes Collection</CardTitle>
          <CardDescription>
            A list of notes stored in your database. Use AI to summarize, extract tasks, or rewrite professionally.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading && <p>Loading notes...</p>}
          {!isLoading && (!notes || notes.length === 0) && (
            <div className="text-center text-muted-foreground py-8">
                You haven&apos;t added any notes yet. Click &quot;Seed Samples&quot; to test.
            </div>
          )}
          {!isLoading && notes && notes.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Content</TableHead>
                  <TableHead className="hidden md:table-cell">
                    Created At
                  </TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {notes.map((note) => (
                  <TableRow key={note.id}>
                    <TableCell className="font-medium">{note.title}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{note.content}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      {formatDate(note.createdAt)}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button aria-haspopup="true" size="icon" variant="ghost" disabled={isSummarizing || isExtracting || isRewriting || isConvertingChecklist}>
                            {(isSummarizing && summarizedNoteTitle === note.title) || 
                             (isExtracting && activeNoteTitle === note.title) || 
                             (isRewriting && rewritingNoteTitle === note.title) ||
                             (isConvertingChecklist && checklistNoteTitle === note.title) ? 
                             <Loader2 className="h-4 w-4 animate-spin" /> : 
                             <MoreHorizontal className="h-4 w-4" />}
                            <span className="sr-only">Toggle menu</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleSummarizeNote(note)}>
                            <Sparkles className="mr-2 h-4 w-4 text-primary" />
                            Summarize AI
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleExtractTasksAction(note)}>
                            <ListTodo className="mr-2 h-4 w-4 text-accent" />
                            Extract Tasks AI
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleConvertToChecklistAction(note)}>
                            <CheckSquare className="mr-2 h-4 w-4 text-primary" />
                            Convert to Checklist AI
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleRewriteNoteAction(note)}>
                            <FileText className="mr-2 h-4 w-4 text-primary" />
                            Rewrite Professional AI
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleEditNoteClick(note)}>
                            <Edit className="mr-2 h-4 w-4" />
                            Edit
                          </DropdownMenuItem>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive">
                                <Trash className="mr-2 h-4 w-4" />
                                Delete
                              </DropdownMenuItem>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  This action cannot be undone. This will permanently delete your note.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  className="bg-destructive hover:bg-destructive/90"
                                  onClick={() => handleDeleteNote(note.id)}
                                >
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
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
              <Sparkles className="h-5 w-5 text-primary" />
              Note Summary: {summarizedNoteTitle}
            </DialogTitle>
            <DialogDescription>
              AI-generated summary of your note content.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm leading-relaxed whitespace-pre-wrap italic bg-muted p-4 rounded-md">
              &quot;{summary}&quot;
            </p>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => handleCopyText(summary)} className="gap-2">
              <Copy className="h-4 w-4" />
              Copy
            </Button>
            <Button onClick={() => setIsSummaryDialogOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isTasksDialogOpen} onOpenChange={setIsTasksDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ListTodo className="h-5 w-5 text-accent" />
              Extracted Tasks: {activeNoteTitle}
            </DialogTitle>
            <DialogDescription>
              Review actionable items extracted from your note. Click a task to add it to your To-dos.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh] py-4">
            <div className="space-y-4 pr-4">
              {extractedTasksData?.tasks.map((task, idx) => (
                <div key={idx} className="flex flex-col gap-2 p-4 rounded-lg border bg-muted/50 hover:bg-muted transition-colors relative group">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{task.title}</span>
                        <Badge className={getPriorityColor(task.priority)}>
                          {task.priority}
                        </Badge>
                      </div>
                      {task.description && <p className="text-sm text-muted-foreground">{task.description}</p>}
                      {task.dueSuggestion && (
                         <div className="flex items-center gap-1 text-xs font-medium text-orange-600 mt-1">
                            <Sparkles className="h-3 w-3" />
                            Suggested Due: {task.dueSuggestion}
                         </div>
                      )}
                    </div>
                    <Button 
                      size="sm" 
                      variant="outline" 
                      className="gap-2 group-hover:bg-primary group-hover:text-primary-foreground transition-all"
                      onClick={() => handleAddExtractedTodo(task)}
                    >
                      <PlusCircle className="h-4 w-4" />
                      Add to To-dos
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
          <DialogFooter>
            <Button onClick={() => setIsTasksDialogOpen(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isRewriteDialogOpen} onOpenChange={setIsRewriteDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Professional Rewrite: {rewritingNoteTitle}
            </DialogTitle>
            <DialogDescription>
              AI has improved the clarity and tone of your note.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
             <ScrollArea className="max-h-[50vh] rounded-md border bg-muted p-4">
                <div className="text-sm leading-relaxed whitespace-pre-wrap">
                  {rewrittenText}
                </div>
             </ScrollArea>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => handleCopyText(rewrittenText)} className="gap-2">
              <Copy className="h-4 w-4" />
              Copy Rewritten Text
            </Button>
            <Button onClick={() => setIsRewriteDialogOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isChecklistDialogOpen} onOpenChange={setIsChecklistDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckSquare className="h-5 w-5 text-primary" />
              AI Checklist: {checklistData?.title || checklistNoteTitle}
            </DialogTitle>
            <DialogDescription>
              The AI has converted your note into a structured checklist.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[50vh] py-4">
            <div className="space-y-2 pr-4">
              {checklistData?.items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between p-3 rounded-md border bg-muted/30 group hover:bg-muted/50 transition-colors">
                  <span className="text-sm font-medium">{item.label}</span>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    className="h-8 w-8 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => handleAddChecklistItemToTodos(item.label)}
                  >
                    <PlusCircle className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </ScrollArea>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" className="gap-2" onClick={handleAddAllToChecklist}>
              <CheckSquare className="h-4 w-4" />
              Add All to To-dos
            </Button>
            <Button onClick={() => setIsChecklistDialogOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
