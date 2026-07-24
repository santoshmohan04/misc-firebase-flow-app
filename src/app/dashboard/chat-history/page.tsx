
"use client";

import { useState } from "react";
import { MessageSquare, MoreHorizontal, Edit, Trash, PlusCircle, Sparkles, Loader2, Brain, Copy, History } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { useCollection, useFirestore, useUser, useMemoFirebase } from "@/firebase";
import { collection, deleteDoc, doc, serverTimestamp, addDoc, getDocs, query, orderBy, updateDoc } from "firebase/firestore";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { summarizeConversation } from "@/ai/flows/summarize-conversation-flow";
import { useToast } from "@/hooks/use-toast";

type Conversation = {
  id: string;
  title: string;
  createdAt: {
    seconds: number;
    nanoseconds: number;
  } | null;
  userId: string;
  contextSummary?: string;
};

export default function ChatHistoryPage() {
  const { user } = useUser();
  const { toast } = useToast();
  const router = useRouter();
  const firestore = useFirestore();
  const conversationsCollectionRef = useMemoFirebase(
    () => (user ? collection(firestore, "users", user.uid, "conversations") : null),
    [user, firestore]
  );
  const { data: conversations, isLoading } = useCollection<Conversation>(conversationsCollectionRef);

  const [isSummarizing, setIsSummarizing] = useState(false);
  const [summary, setSummary] = useState("");
  const [isSummaryDialogOpen, setIsSummaryDialogOpen] = useState(false);
  const [activeConvoTitle, setActiveConvoTitle] = useState("");

  const handleDeleteConversation = async (conversationId: string) => {
    if (!conversationsCollectionRef) return;
    await deleteDoc(doc(conversationsCollectionRef, conversationId));
  };
  
  const handleNewConversation = async () => {
    if (!conversationsCollectionRef || !user) return;
    
    const newConversation = {
      title: `New Conversation ${new Date().toLocaleString()}`,
      createdAt: serverTimestamp(),
      userId: user.uid,
    };
    const docRef = await addDoc(conversationsCollectionRef, newConversation);
    router.push(`/dashboard/realtime?conversationId=${docRef.id}`);
  }

  const handleSummarizeConversation = async (convo: Conversation) => {
    if (!user) return;
    setIsSummarizing(true);
    setActiveConvoTitle(convo.title);
    try {
      const messagesRef = collection(firestore, 'users', user.uid, 'conversations', convo.id, 'messages');
      const q = query(messagesRef, orderBy('timestamp', 'asc'));
      const snapshot = await getDocs(q);
      
      const messagesText = snapshot.docs
        .map(doc => {
          const data = doc.data();
          return `${data.role}: ${data.content}`;
        })
        .join('\n');

      if (!messagesText) {
        throw new Error("This conversation has no messages to summarize.");
      }

      const result = await summarizeConversation({ conversationMessages: messagesText });
      
      // Persist the summary to Firestore
      const convoDocRef = doc(firestore, 'users', user.uid, 'conversations', convo.id);
      await updateDoc(convoDocRef, { contextSummary: result.summary });

      setSummary(result.summary);
      setIsSummaryDialogOpen(true);
      toast({
        title: "Summary Saved",
        description: "Contextual memory has been persisted to Firestore.",
      });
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

  const handleViewSummary = (convo: Conversation) => {
    if (convo.contextSummary) {
      setSummary(convo.contextSummary);
      setActiveConvoTitle(convo.title);
      setIsSummaryDialogOpen(true);
    }
  };

  const handleCopySummary = () => {
    navigator.clipboard.writeText(summary);
    toast({
      title: "Copied!",
      description: "Contextual memory copied to clipboard.",
    });
  };

  const formatDate = (timestamp: Conversation['createdAt']) => {
    if (!timestamp) return "Just now";
    const date = new Date(timestamp.seconds * 1000);
    return date.toLocaleString();
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold md:text-2xl">Chat History</h1>
         <Button size="sm" className="gap-1" onClick={handleNewConversation}>
              <PlusCircle className="h-3.5 w-3.5" />
              <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">
                New Chat
              </span>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Saved Conversations</CardTitle>
          <CardDescription>
            A list of all your past chat sessions. Use AI to extract contextual memories.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading && <p>Loading history...</p>}
          {!isLoading && (!conversations || conversations.length === 0) && (
            <div className="text-center text-muted-foreground py-8">
                <MessageSquare className="mx-auto h-12 w-12" />
                <p className="mt-4">You don&apos;t have any saved conversations yet.</p>
                 <Button onClick={handleNewConversation} className="mt-4">
                    Start a new Chat
                </Button>
            </div>
          )}
          {!isLoading && conversations && conversations.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead className="hidden md:table-cell">
                    Status
                  </TableHead>
                  <TableHead className="hidden md:table-cell">
                    Created At
                  </TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {conversations.map((convo) => (
                  <TableRow key={convo.id}>
                    <TableCell className="font-medium">
                      <div className="flex flex-col">
                        <span>{convo.title}</span>
                        {convo.contextSummary && (
                          <span className="text-xs text-muted-foreground line-clamp-1 max-w-[300px] mt-1 italic">
                            {convo.contextSummary}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {convo.contextSummary ? (
                        <Badge variant="secondary" className="gap-1">
                          <History className="h-3 w-3" />
                          Summarized
                        </Badge>
                      ) : (
                        <Badge variant="outline">New</Badge>
                      )}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {formatDate(convo.createdAt)}
                    </TableCell>
                    <TableCell>
                       <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button aria-haspopup="true" size="icon" variant="ghost" disabled={isSummarizing && activeConvoTitle === convo.title}>
                            {isSummarizing && activeConvoTitle === convo.title ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
                            <span className="sr-only">Toggle menu</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                           <DropdownMenuItem onClick={() => handleSummarizeConversation(convo)}>
                            <Sparkles className="mr-2 h-4 w-4 text-primary" />
                            {convo.contextSummary ? "Refresh Summary" : "Summarize AI"}
                          </DropdownMenuItem>
                          {convo.contextSummary && (
                            <DropdownMenuItem onClick={() => handleViewSummary(convo)}>
                              <Brain className="mr-2 h-4 w-4 text-accent" />
                              View Memory
                            </DropdownMenuItem>
                          )}
                           <DropdownMenuItem asChild>
                            <Link href={`/dashboard/realtime?conversationId=${convo.id}`} className="flex items-center w-full">
                                <Edit className="mr-2 h-4 w-4" />
                                View/Edit
                            </Link>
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
                                  This action cannot be undone. This will permanently delete your conversation document, but not the messages within it.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  className="bg-destructive hover:bg-destructive/90"
                                  onClick={() => handleDeleteConversation(convo.id)}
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
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-primary" />
              Contextual Memory: {activeConvoTitle}
            </DialogTitle>
            <DialogDescription>
              AI-generated summary focusing on intent, decisions, and unresolved items. Persisted in conversation record.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="rounded-md border bg-muted p-4">
              <p className="text-sm leading-relaxed whitespace-pre-wrap">
                {summary}
              </p>
            </div>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={handleCopySummary} className="gap-2">
              <Copy className="h-4 w-4" />
              Copy Memory
            </Button>
            <Button onClick={() => setIsSummaryDialogOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
