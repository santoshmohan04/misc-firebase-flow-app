
"use client";

import React, { useState, useMemo } from 'react';
import { useUser, useFirestore, useCollection, useMemoFirebase, useDoc } from '@/firebase';
import { collection, serverTimestamp, doc, increment } from 'firebase/firestore';
import { addDocumentNonBlocking, updateDocumentNonBlocking, deleteDocumentNonBlocking, setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Progress } from '@/components/ui/progress';
import { 
  PlusCircle, 
  Trash, 
  MoreHorizontal, 
  Info, 
  CheckSquare, 
  Sparkles, 
  Loader2, 
  Pin, 
  PinOff,
  ChevronDown,
  ChevronUp,
  RefreshCw,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip"
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

type Subtask = {
  id: string;
  label: string;
  completed: boolean;
};

type Todo = {
  id: string;
  task: string;
  completed: boolean;
  isPinned?: boolean;
  isDeleted?: boolean;
  isRecurring?: boolean;
  recurrencePattern?: 'daily' | 'weekly' | 'monthly';
  subtasks?: Subtask[];
  createdAt: {
    seconds: number;
    nanoseconds: number;
  } | null;
};

export function Todos() {
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  const [newTask, setNewTask] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [expandedTodoIds, setExpandedTodoIds] = useState<Set<string>>(new Set());
  const [newSubtaskLabel, setNewSubtaskLabel] = useState<Record<string, string>>({});

  const todosCollectionRef = useMemoFirebase(
    () => (user ? collection(firestore, 'users', user.uid, 'todos') : null),
    [user, firestore]
  );
  
  const metricsDocRef = useMemoFirebase(
    () => (user ? doc(firestore, 'users', user.uid, 'metrics', 'stats') : null),
    [user, firestore]
  );

  const { data: rawTodos, isLoading } = useCollection<Todo>(todosCollectionRef);

  const todos = useMemo(() => {
    if (!rawTodos) return [];
    return rawTodos
      .filter(t => !t.isDeleted)
      .sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
      });
  }, [rawTodos]);

  const updateMetricsOnTaskCompletion = (isCompleting: boolean) => {
    if (!metricsDocRef) return;
    
    const today = format(new Date(), 'yyyy-MM-dd');
    
    // Use setDocumentNonBlocking with merge: true to ensure document existence
    setDocumentNonBlocking(metricsDocRef, {
      score: increment(isCompleting ? 10 : -10),
      totalTasksCompleted: increment(isCompleting ? 1 : 0),
      lastActivityDate: today,
    }, { merge: true });
  };

  const handleAddTodo = () => {
    if (!todosCollectionRef || !newTask.trim()) return;

    const newTodo = {
      task: newTask.trim(),
      completed: false,
      isPinned: false,
      isDeleted: false,
      isRecurring: false,
      subtasks: [],
      createdAt: serverTimestamp(),
    };
    addDocumentNonBlocking(todosCollectionRef, newTodo);
    setNewTask('');
    setIsAdding(false);
  };

  const handleToggleTodo = (todo: Todo) => {
    if (!todosCollectionRef) return;
    const isNowCompleted = !todo.completed;
    const todoDocRef = doc(todosCollectionRef, todo.id);
    
    updateDocumentNonBlocking(todoDocRef, { completed: isNowCompleted });
    
    // Track productivity points
    updateMetricsOnTaskCompletion(isNowCompleted);
    
    if (isNowCompleted) {
      toast({
        title: "Goal Reached!",
        description: "+10 Productivity Points earned.",
      });
    }
  };

  const handleTogglePin = (todo: Todo) => {
    if (!todosCollectionRef) return;
    const todoDocRef = doc(todosCollectionRef, todo.id);
    updateDocumentNonBlocking(todoDocRef, { isPinned: !todo.isPinned });
  };

  const handleToggleRecurring = (todo: Todo, pattern: 'daily' | 'weekly' | 'monthly' | null) => {
    if (!todosCollectionRef) return;
    const todoDocRef = doc(todosCollectionRef, todo.id);
    updateDocumentNonBlocking(todoDocRef, { 
      isRecurring: !!pattern,
      recurrencePattern: pattern
    });
    toast({
      title: pattern ? "Recurring Set" : "Recurrence Removed",
      description: pattern ? `This task will now repeat ${pattern}.` : "Task is now a one-off.",
    });
  };

  const handleSoftDelete = (todo: Todo) => {
    if (!todosCollectionRef) return;
    const todoDocRef = doc(todosCollectionRef, todo.id);
    updateDocumentNonBlocking(todoDocRef, { 
      isDeleted: true,
      deletedAt: serverTimestamp() 
    });
    toast({
      title: "Moved to Trash",
      description: `"${todo.task}" has been moved to the trash.`,
    });
  };

  const handleToggleSubtask = (todo: Todo, subtaskIndex: number) => {
    if (!todosCollectionRef || !todo.subtasks) return;
    const updatedSubtasks = [...todo.subtasks];
    updatedSubtasks[subtaskIndex].completed = !updatedSubtasks[subtaskIndex].completed;
    
    const todoDocRef = doc(todosCollectionRef, todo.id);
    updateDocumentNonBlocking(todoDocRef, { subtasks: updatedSubtasks });
  };

  const handleAddSubtask = (todo: Todo) => {
    const label = newSubtaskLabel[todo.id];
    if (!todosCollectionRef || !label?.trim()) return;

    const newSubtask: Subtask = {
      id: crypto.randomUUID(),
      label: label.trim(),
      completed: false
    };

    const updatedSubtasks = [...(todo.subtasks || []), newSubtask];
    const todoDocRef = doc(todosCollectionRef, todo.id);
    updateDocumentNonBlocking(todoDocRef, { subtasks: updatedSubtasks });
    setNewSubtaskLabel(prev => ({ ...prev, [todo.id]: '' }));
  };

  const toggleExpand = (id: string) => {
    setExpandedTodoIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const calculateProgress = (todo: Todo) => {
    if (!todo.subtasks || todo.subtasks.length === 0) return todo.completed ? 100 : 0;
    const completed = todo.subtasks.filter(s => s.completed).length;
    return Math.round((completed / todo.subtasks.length) * 100);
  };

  return (
    <Card className="col-span-1 lg:col-span-4 shadow-md">
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex items-center gap-2">
            <CardTitle>My Focus Tasks</CardTitle>
             <TooltipProvider>
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Info className="h-4 w-4 text-muted-foreground cursor-pointer" />
                    </TooltipTrigger>
                    <TooltipContent>
                        <p>Tasks with pinning, subtasks, and progress tracking.</p>
                    </TooltipContent>
                </Tooltip>
            </TooltipProvider>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-4">
            {isAdding ? (
                 <div className="flex items-center gap-2">
                    <Input 
                        value={newTask}
                        onChange={(e) => setNewTask(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAddTodo()}
                        placeholder="What needs to be done?"
                        autoFocus
                    />
                    <Button onClick={handleAddTodo} size="sm">Add</Button>
                    <Button onClick={() => setIsAdding(false)} size="sm" variant="ghost">Cancel</Button>
                 </div>
            ) : (
                <Button variant="ghost" onClick={() => setIsAdding(true)} className="w-full justify-start gap-2 text-muted-foreground hover:text-foreground">
                    <PlusCircle className="h-4 w-4" />
                    Add task
                </Button>
            )}
        </div>

        {isLoading && <p className="text-muted-foreground text-center py-4">Loading tasks...</p>}

        {!isLoading && todos.length === 0 && (
            <div className="text-center text-muted-foreground py-12">
                <CheckSquare className="mx-auto h-12 w-12 opacity-20" />
                <p className="mt-4">Your workspace is clear.</p>
            </div>
        )}

        {!isLoading && todos.length > 0 && (
            <div className="space-y-3">
                {todos.map(todo => {
                    const isExpanded = expandedTodoIds.has(todo.id);
                    const progress = calculateProgress(todo);
                    const hasSubtasks = todo.subtasks && todo.subtasks.length > 0;

                    return (
                        <div key={todo.id} className={cn(
                          "group flex flex-col gap-2 rounded-lg border p-3 transition-all hover:border-primary/50",
                          todo.isPinned && "bg-primary/5 border-primary/30",
                          todo.completed && "bg-muted/30"
                        )}>
                            <div className="flex items-center gap-3">
                                <Checkbox 
                                    id={`todo-${todo.id}`}
                                    checked={todo.completed}
                                    onCheckedChange={() => handleToggleTodo(todo)}
                                />
                                <div className="flex-1 flex flex-col">
                                    <div className="flex items-center gap-2">
                                      <label 
                                          htmlFor={`todo-${todo.id}`}
                                          className={cn(
                                            "text-sm font-medium cursor-pointer",
                                            todo.completed && 'text-muted-foreground line-through'
                                          )}
                                      >
                                          {todo.task}
                                      </label>
                                      {todo.isRecurring && (
                                        <RefreshCw className="h-3 w-3 text-primary animate-pulse" title={`Repeats ${todo.recurrencePattern}`} />
                                      )}
                                    </div>
                                    {hasSubtasks && (
                                      <div className="flex items-center gap-2 mt-1">
                                        <Progress value={progress} className="h-1.5 w-24" />
                                        <span className="text-[10px] text-muted-foreground font-mono">
                                          {todo.subtasks!.filter(s => s.completed).length}/{todo.subtasks!.length}
                                        </span>
                                      </div>
                                    )}
                                </div>
                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className={cn("h-7 w-7", todo.isPinned ? "text-primary" : "text-muted-foreground")}
                                      onClick={() => handleTogglePin(todo)}
                                    >
                                      {todo.isPinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 text-muted-foreground"
                                      onClick={() => toggleExpand(todo.id)}
                                    >
                                      {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                    </Button>
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon" className="h-7 w-7">
                                          <MoreHorizontal className="h-4 w-4" />
                                        </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="end">
                                        <DropdownMenuItem onClick={() => handleToggleRecurring(todo, 'daily')}>
                                          <RefreshCw className="mr-2 h-4 w-4" /> Repeat Daily
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => handleToggleRecurring(todo, 'weekly')}>
                                          <RefreshCw className="mr-2 h-4 w-4" /> Repeat Weekly
                                        </DropdownMenuItem>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem onClick={() => handleSoftDelete(todo)} className="text-destructive">
                                          <Trash className="mr-2 h-4 w-4" />
                                          Move to Trash
                                        </DropdownMenuItem>
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                </div>
                            </div>

                            {isExpanded && (
                              <div className="pl-9 pr-2 py-2 space-y-3 border-l ml-2 border-primary/20">
                                {todo.subtasks?.map((sub, idx) => (
                                  <div key={sub.id} className="flex items-center gap-2 group/sub">
                                    <Checkbox 
                                      id={`sub-${sub.id}`} 
                                      checked={sub.completed}
                                      onCheckedChange={() => handleToggleSubtask(todo, idx)}
                                      className="h-3.5 w-3.5"
                                    />
                                    <label 
                                      htmlFor={`sub-${sub.id}`}
                                      className={cn(
                                        "text-xs cursor-pointer",
                                        sub.completed && "text-muted-foreground line-through"
                                      )}
                                    >
                                      {sub.label}
                                    </label>
                                  </div>
                                ))}
                                <div className="flex items-center gap-2 pt-1">
                                  <Input 
                                    size={1}
                                    placeholder="Add subtask..."
                                    className="h-7 text-xs"
                                    value={newSubtaskLabel[todo.id] || ''}
                                    onChange={(e) => setNewSubtaskLabel(prev => ({ ...prev, [todo.id]: e.target.value }))}
                                    onKeyDown={(e) => e.key === 'Enter' && handleAddSubtask(todo)}
                                  />
                                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => handleAddSubtask(todo)}>
                                    <PlusCircle className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              </div>
                            )}
                        </div>
                    );
                })}
            </div>
        )}
      </CardContent>
    </Card>
  );
}
