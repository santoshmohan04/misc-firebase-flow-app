
"use client";

import { useMemo } from "react";
import { Trash2, RotateCcw, FileText, CheckSquare, Database } from "lucide-react";
import { useUser, useFirestore, useCollection, useMemoFirebase } from "@/firebase";
import { collection, doc } from "firebase/firestore";
import { updateDocumentNonBlocking, deleteDocumentNonBlocking } from "@/firebase/non-blocking-updates";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type DeletedItem = {
  id: string;
  type: 'note' | 'todo';
  label: string;
  deletedAt: { seconds: number } | null;
};

export default function TrashPage() {
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();

  const notesRef = useMemoFirebase(
    () => (user ? collection(firestore, `users/${user.uid}/notes`) : null),
    [user, firestore]
  );
  const todosRef = useMemoFirebase(
    () => (user ? collection(firestore, `users/${user.uid}/todos`) : null),
    [user, firestore]
  );

  const { data: rawNotes, isLoading: isLoadingNotes } = useCollection<any>(notesRef);
  const { data: rawTodos, isLoading: isLoadingTodos } = useCollection<any>(todosRef);

  const deletedItems = useMemo(() => {
    const items: DeletedItem[] = [];
    
    if (rawNotes) {
      rawNotes.filter(n => n.isDeleted).forEach(n => {
        items.push({ id: n.id, type: 'note', label: n.title, deletedAt: n.deletedAt });
      });
    }
    
    if (rawTodos) {
      rawTodos.filter(t => t.isDeleted).forEach(t => {
        items.push({ id: t.id, type: 'todo', label: t.task, deletedAt: t.deletedAt });
      });
    }

    return items.sort((a, b) => (b.deletedAt?.seconds || 0) - (a.deletedAt?.seconds || 0));
  }, [rawNotes, rawTodos]);

  const handleRestore = (item: DeletedItem) => {
    const ref = item.type === 'note' ? notesRef : todosRef;
    if (!ref) return;
    
    const docRef = doc(ref, item.id);
    updateDocumentNonBlocking(docRef, { isDeleted: false, deletedAt: null });
    
    toast({
      title: "Restored",
      description: `"${item.label}" has been restored.`,
    });
  };

  const handlePermanentDelete = (item: DeletedItem) => {
    const ref = item.type === 'note' ? notesRef : todosRef;
    if (!ref) return;
    
    const docRef = doc(ref, item.id);
    deleteDocumentNonBlocking(docRef);
    
    toast({
      title: "Permanently Deleted",
      description: `"${item.label}" has been removed forever.`,
    });
  };

  const isLoading = isLoadingNotes || isLoadingTodos;

  return (
    <div className="flex-1 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold md:text-2xl">Trash Bin</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trash2 className="h-5 w-5 text-destructive" />
            Recently Deleted
          </CardTitle>
          <CardDescription>
            Items here will be deleted permanently if manually cleared. You can restore them anytime.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-center py-12 text-muted-foreground">Loading trash...</p>
          ) : deletedItems.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed rounded-lg">
              <Database className="mx-auto h-12 w-12 opacity-10" />
              <p className="mt-4 text-muted-foreground">Your trash is empty.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead>Deleted At</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {deletedItems.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <Badge variant="outline" className="gap-1">
                        {item.type === 'note' ? <FileText className="h-3 w-3" /> : <CheckSquare className="h-3 w-3" />}
                        {item.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">{item.label}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {item.deletedAt ? new Date(item.deletedAt.seconds * 1000).toLocaleString() : 'Recently'}
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button variant="outline" size="sm" onClick={() => handleRestore(item)} className="gap-1">
                        <RotateCcw className="h-3 w-3" /> Restore
                      </Button>
                      <Button variant="destructive" size="sm" onClick={() => handlePermanentDelete(item)}>
                        Delete Forever
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
