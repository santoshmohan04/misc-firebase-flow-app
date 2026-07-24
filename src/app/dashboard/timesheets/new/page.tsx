'use client';

import React, { useState, useEffect, useMemo, Suspense, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { 
  ArrowLeft, 
  Save, 
  Send, 
  Calendar as CalendarIcon, 
  Clock,
  AlertTriangle,
  ChevronDown,
  Info,
  PenTool,
  Upload,
  CalendarDays,
  Clock3,
  MessageSquare,
  Loader2,
  Zap,
  Settings,
  XCircle
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useUser, useFirestore, useMemoFirebase, useDoc, useStorage } from "@/firebase";
import { collection, serverTimestamp, doc } from 'firebase/firestore';
import { addDocumentNonBlocking, setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { uploadSignatureImage } from '@/firebase/storage';
import { useToast } from '@/hooks/use-toast';
import { startOfWeek, endOfWeek, addDays, format, differenceInMinutes, parse, isValid } from 'date-fns';
import { cn } from '@/lib/utils';
import Image from 'next/image';

type DayEntry = {
  day: string;
  date: Date;
  regularTimeIn1: string;
  regularTimeOut1: string;
  regularTimeIn2: string;
  regularTimeOut2: string;
  holidayHours: number;
  leaveHours: number;
  overtimeIn: string;
  overtimeOut: string;
  reason: string;
};

function NewTimesheetForm() {
  const { user } = useUser();
  const firestore = useFirestore();
  const storage = useStorage();
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const timesheetId = searchParams.get('id');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [showOvertime, setShowOvertime] = useState(true);
  const [signatureType, setSignatureType] = useState<'profile' | 'upload'>('profile');
  const [uploadedSignatureUrl, setUploadedSignatureUrl] = useState<string | null>(null);
  const [isUploadingSignature, setIsUploadingSignature] = useState(false);
  const [entries, setEntries] = useState<DayEntry[]>([]);
  const [isDataLoaded, setIsDataLoaded] = useState(false);

  // User-defined autofill defaults
  const [autofillDefaults, setAutofillDefaults] = useState({
    in1: '09:00',
    out1: '13:00',
    in2: '14:00',
    out2: '18:00'
  });

  const weekStart = useMemo(() => startOfWeek(selectedDate, { weekStartsOn: 1 }), [selectedDate]);
  const weekEnd = useMemo(() => endOfWeek(selectedDate, { weekStartsOn: 1 }), [selectedDate]);

  const timesheetRef = useMemoFirebase(
    () => (user && timesheetId ? doc(firestore, 'users', user.uid, 'timesheets', timesheetId) : null),
    [user, firestore, timesheetId]
  );
  const { data: existingTimesheet, isLoading: isLoadingExisting } = useDoc<any>(timesheetRef);

  useEffect(() => {
    if (existingTimesheet && !isDataLoaded) {
      let start = new Date();
      if (existingTimesheet.weekStartDate && typeof existingTimesheet.weekStartDate === 'string') {
        const parsed = parse(existingTimesheet.weekStartDate, 'yyyy-MM-dd', new Date());
        if (isValid(parsed)) start = parsed;
      }
      setSelectedDate(start);
      setSignatureType(existingTimesheet.signatureType || 'profile');
      setUploadedSignatureUrl(existingTimesheet.uploadedSignatureUrl || null);
      
      const rawEntries = existingTimesheet.entries || [];
      const mappedEntries = rawEntries.map((e: any) => {
        let entryDate = new Date();
        if (e.date && typeof e.date === 'string') {
          const parsed = parse(e.date, 'yyyy-MM-dd', new Date());
          if (isValid(parsed)) entryDate = parsed;
        }
        return {
          day: e.day || 'Day',
          regularTimeIn1: e.regularTimeIn1 || '',
          regularTimeOut1: e.regularTimeOut1 || '',
          regularTimeIn2: e.regularTimeIn2 || '',
          regularTimeOut2: e.regularTimeOut2 || '',
          holidayHours: e.holidayHours || 0,
          leaveHours: e.leaveHours || 0,
          overtimeIn: e.overtimeIn || '',
          overtimeOut: e.overtimeOut || '',
          reason: e.reason || '',
          ...e,
          date: entryDate
        };
      });
      setEntries(mappedEntries);
      setIsDataLoaded(true);
    } else if (!timesheetId && !isDataLoaded) {
      const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      const initialEntries = days.map((day, index) => ({
        day,
        date: addDays(weekStart, index),
        regularTimeIn1: '',
        regularTimeOut1: '',
        regularTimeIn2: '',
        regularTimeOut2: '',
        holidayHours: 0,
        leaveHours: 0,
        overtimeIn: '',
        overtimeOut: '',
        reason: ''
      }));
      setEntries(initialEntries);
      setIsDataLoaded(true);
    }
  }, [weekStart, existingTimesheet, timesheetId, isDataLoaded]);

  const calculateHours = (start: string, end: string) => {
    if (!start || !end) return 0;
    try {
      const s = parse(start, 'HH:mm', new Date());
      const e = parse(end, 'HH:mm', new Date());
      if (!isValid(s) || !isValid(e)) return 0;
      const diff = differenceInMinutes(e, s);
      return Math.max(0, diff / 60);
    } catch {
      return 0;
    }
  };

  const totals = useMemo(() => {
    let regTotal = 0;
    let otTotal = 0;

    entries.forEach(e => {
      const reg = calculateHours(e.regularTimeIn1, e.regularTimeOut1) + 
                  calculateHours(e.regularTimeIn2, e.regularTimeOut2) + 
                  (Number(e.holidayHours) || 0) + (Number(e.leaveHours) || 0);
      const ot = calculateHours(e.overtimeIn, e.overtimeOut);
      regTotal += reg;
      otTotal += ot;
    });

    return { regTotal, otTotal };
  }, [entries]);

  const handleEntryChange = (index: number, field: keyof DayEntry, value: any) => {
    const newEntries = [...entries];
    (newEntries[index] as any)[field] = value;
    setEntries(newEntries);
  };

  const handleAutofill = () => {
    const autofilled = entries.map(entry => {
      const isWeekday = !['Saturday', 'Sunday'].includes(entry.day);
      if (isWeekday) {
        return {
          ...entry,
          regularTimeIn1: autofillDefaults.in1,
          regularTimeOut1: autofillDefaults.out1,
          regularTimeIn2: autofillDefaults.in2,
          regularTimeOut2: autofillDefaults.out2,
        };
      }
      return entry;
    });
    setEntries(autofilled);
    toast({
      title: "Autofill Applied",
      description: `Applied ${autofillDefaults.in1} - ${autofillDefaults.out2} to all weekdays.`,
    });
  };

  const handleSignatureFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user || !storage) return;

    if (file.size > 2 * 1024 * 1024) {
      toast({
        variant: "destructive",
        title: "File too large",
        description: "Signature image must be under 2MB."
      });
      return;
    }

    setIsUploadingSignature(true);
    try {
      const url = await uploadSignatureImage(storage, user, file);
      setUploadedSignatureUrl(url);
      setSignatureType('upload');
      toast({
        title: "Signature Uploaded",
        description: "Your handwritten signature has been saved to this log."
      });
    } catch (error: any) {
      console.error("Signature upload failed:", error);
      toast({
        variant: "destructive",
        title: "Upload Failed",
        description: error.message || "Could not upload signature. Please check your connection and try again."
      });
    } finally {
      setIsUploadingSignature(false);
      // Reset input value to allow re-uploading the same file if needed
      if (e.target) e.target.value = '';
    }
  };

  const handleSubmit = async (status: 'Submitted' | 'Draft') => {
    if (!user) return;

    if (status === 'Submitted' && totals.regTotal < 40) {
      toast({
        variant: "destructive",
        title: "Incomplete Timesheet",
        description: "Standard work week requires at least 40 regular hours.",
      });
      return;
    }
    
    const timesheetData = {
      weekStartDate: format(weekStart, 'yyyy-MM-dd'),
      weekEndDate: format(weekEnd, 'yyyy-MM-dd'),
      totalRegularHours: totals.regTotal,
      totalOvertimeHours: totals.otTotal,
      status,
      signatureType,
      uploadedSignatureUrl,
      entries: entries.map(e => ({
        ...e,
        date: format(e.date, 'yyyy-MM-dd')
      })),
      updatedAt: serverTimestamp(),
      ...(timesheetId ? {} : { createdAt: serverTimestamp() })
    };

    if (timesheetId && timesheetRef) {
      setDocumentNonBlocking(timesheetRef, timesheetData, { merge: true });
    } else {
      const timesheetsRef = collection(firestore, 'users', user.uid, 'timesheets');
      addDocumentNonBlocking(timesheetsRef, timesheetData);
    }
    
    toast({
      title: status === 'Submitted' ? (timesheetId ? "Timesheet Updated" : "Timesheet Submitted") : "Draft Saved",
      description: `Processed for ${format(weekStart, 'MMM dd')} - ${format(weekEnd, 'MMM dd, yyyy')}.`,
    });
    
    router.push('/dashboard/timesheets');
  };

  if (isLoadingExisting) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-6 max-w-[1400px] mx-auto p-2">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between bg-card p-4 rounded-xl border shadow-sm gap-4">
        <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" asChild>
                <Link href="/dashboard/timesheets">
                    <ArrowLeft className="h-5 w-5" />
                </Link>
            </Button>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-accent">{timesheetId ? 'Edit Timesheet' : 'Weekly Timesheet'}</h1>
              <p className="text-xs text-muted-foreground">Detailed time entry for the IT Service Desk</p>
            </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          
          <div className="flex items-center border rounded-md overflow-hidden bg-background">
            <Button 
              variant="ghost" 
              size="sm" 
              className="rounded-none border-r px-3 gap-2 text-primary hover:bg-primary/5 h-9" 
              onClick={handleAutofill}
            >
              <Zap className="h-4 w-4" />
              Autofill ({autofillDefaults.in1.split(':')[0]} - {autofillDefaults.out2.split(':')[0]})
            </Button>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="sm" className="rounded-none px-2 h-9">
                  <Settings className="h-4 w-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80">
                <div className="grid gap-4">
                  <div className="space-y-2">
                    <h4 className="font-medium leading-none">Autofill Defaults</h4>
                    <p className="text-sm text-muted-foreground">Configure standard working hours.</p>
                  </div>
                  <div className="grid gap-4">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-[10px] uppercase font-bold text-muted-foreground">Shift 1 In</Label>
                        <Input type="time" value={autofillDefaults.in1} onChange={(e) => setAutofillDefaults({...autofillDefaults, in1: e.target.value})} className="h-8 text-xs" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] uppercase font-bold text-muted-foreground">Shift 1 Out</Label>
                        <Input type="time" value={autofillDefaults.out1} onChange={(e) => setAutofillDefaults({...autofillDefaults, out1: e.target.value})} className="h-8 text-xs" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-[10px] uppercase font-bold text-muted-foreground">Shift 2 In</Label>
                        <Input type="time" value={autofillDefaults.in2} onChange={(e) => setAutofillDefaults({...autofillDefaults, in2: e.target.value})} className="h-8 text-xs" />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] uppercase font-bold text-muted-foreground">Shift 2 Out</Label>
                        <Input type="time" value={autofillDefaults.out2} onChange={(e) => setAutofillDefaults({...autofillDefaults, out2: e.target.value})} className="h-8 text-xs" />
                      </div>
                    </div>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2" disabled={!!timesheetId}>
                <CalendarDays className="h-4 w-4" />
                Week: {format(weekStart, 'MMM dd')} - {format(weekEnd, 'MMM dd, yyyy')}
                {!timesheetId && <ChevronDown className="h-3 w-3 opacity-50" />}
              </Button>
            </PopoverTrigger>
            {!timesheetId && (
              <PopoverContent className="w-auto p-0" align="end">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={(d) => {
                    if (d) {
                      setSelectedDate(d);
                      setIsDataLoaded(false);
                    }
                  }}
                  initialFocus
                />
              </PopoverContent>
            )}
          </Popover>
          <Button variant="outline" size="sm" onClick={() => setShowOvertime(!showOvertime)}>
            {showOvertime ? "Hide Overtime" : "Show Overtime"}
          </Button>
        </div>
      </div>

      <div className="bg-destructive/10 text-destructive text-[10px] font-bold p-2 rounded flex items-center gap-2">
        <AlertTriangle className="h-3 w-3" />
        Total Time must be in 30-minute intervals
      </div>

      <div className="overflow-x-auto rounded-lg border shadow-lg bg-card">
        <table className="w-full text-[10px] border-collapse">
          <thead>
            <tr className="bg-accent text-accent-foreground">
              <th colSpan={2} className="p-2 border-r border-accent-foreground/20">Time Entry</th>
              <th colSpan={5} className="p-2 border-r border-accent-foreground/20">Regular Hours</th>
              <th colSpan={2} className="p-2 border-r border-accent-foreground/20">Non-working Hrs</th>
              {showOvertime && <th colSpan={4} className="p-2 border-r border-accent-foreground/20">Overtime Hours</th>}
              <th className="p-2">Action</th>
            </tr>
            <tr className="bg-accent/90 text-accent-foreground">
              <th className="p-2 font-medium w-[80px]">Day</th>
              <th className="p-2 font-medium w-[100px] border-r border-accent-foreground/20">Date</th>
              <th className="p-2 font-medium">Time In</th>
              <th className="p-2 font-medium">Time Out</th>
              <th className="p-2 font-medium">Time In</th>
              <th className="p-2 font-medium">Time Out</th>
              <th className="p-2 font-medium border-r border-accent-foreground/20">Total</th>
              <th className="p-2 font-medium">Holiday</th>
              <th className="p-2 font-medium border-r border-accent-foreground/20">Leave</th>
              {showOvertime && (
                <>
                  <th className="p-2 font-medium">Time In</th>
                  <th className="p-2 font-medium">Time Out</th>
                  <th className="p-2 font-medium">OT Total</th>
                  <th className="p-2 font-medium border-r border-accent-foreground/20">Reason</th>
                </>
              )}
              <th className="p-2 font-medium"></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {entries.map((entry, idx) => {
              const regTotal = calculateHours(entry.regularTimeIn1, entry.regularTimeOut1) + 
                               calculateHours(entry.regularTimeIn2, entry.regularTimeOut2);
              const otTotal = calculateHours(entry.overtimeIn, entry.overtimeOut);
              
              return (
                <tr key={idx} className={cn("hover:bg-muted/30 transition-colors", idx % 2 === 0 ? "bg-background" : "bg-muted/10")}>
                  <td className="p-2 font-medium text-center">{entry.day}</td>
                  <td className="p-2 text-center border-r">{format(entry.date, 'MMM dd yyyy')}</td>
                  <td className="p-1"><Input type="time" value={entry.regularTimeIn1} onChange={(e) => handleEntryChange(idx, 'regularTimeIn1', e.target.value)} className="h-7 text-[10px] p-1" /></td>
                  <td className="p-1"><Input type="time" value={entry.regularTimeOut1} onChange={(e) => handleEntryChange(idx, 'regularTimeOut1', e.target.value)} className="h-7 text-[10px] p-1" /></td>
                  <td className="p-1"><Input type="time" value={entry.regularTimeIn2} onChange={(e) => handleEntryChange(idx, 'regularTimeIn2', e.target.value)} className="h-7 text-[10px] p-1" /></td>
                  <td className="p-1"><Input type="time" value={entry.regularTimeOut2} onChange={(e) => handleEntryChange(idx, 'regularTimeOut2', e.target.value)} className="h-7 text-[10px] p-1" /></td>
                  <td className="p-2 text-center font-bold border-r">{regTotal.toFixed(2)}</td>
                  <td className="p-1">
                    <Select value={(entry.holidayHours ?? 0).toString()} onValueChange={(v) => handleEntryChange(idx, 'holidayHours', parseFloat(v))}>
                      <SelectTrigger className="h-7 text-[10px] p-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">0</SelectItem>
                        <SelectItem value="4">4</SelectItem>
                        <SelectItem value="8">8</SelectItem>
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="p-1 border-r">
                    <Select value={(entry.leaveHours ?? 0).toString()} onValueChange={(v) => handleEntryChange(idx, 'leaveHours', parseFloat(v))}>
                      <SelectTrigger className="h-7 text-[10px] p-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">0</SelectItem>
                        <SelectItem value="4">4</SelectItem>
                        <SelectItem value="8">8</SelectItem>
                      </SelectContent>
                    </Select>
                  </td>
                  {showOvertime && (
                    <>
                      <td className="p-1"><Input type="time" value={entry.overtimeIn} onChange={(e) => handleEntryChange(idx, 'overtimeIn', e.target.value)} className="h-7 text-[10px] p-1" /></td>
                      <td className="p-1"><Input type="time" value={entry.overtimeOut} onChange={(e) => handleEntryChange(idx, 'overtimeOut', e.target.value)} className="h-7 text-[10px] p-1" /></td>
                      <td className="p-2 text-center font-bold">{otTotal.toFixed(2)}</td>
                      <td className="p-1 border-r"><Input placeholder="..." value={entry.reason} onChange={(e) => handleEntryChange(idx, 'reason', e.target.value)} className="h-7 text-[10px] p-1" /></td>
                    </>
                  )}
                  <td className="p-1 text-center"><Button variant="ghost" size="icon" className="h-6 w-6"><MessageSquare className="h-3 w-3" /></Button></td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="bg-muted/50">
            <tr>
              <td colSpan={showOvertime ? 14 : 10} className="p-4 text-right">
                <div className="flex justify-end gap-6 items-center">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-accent uppercase tracking-wider">Total Regular Hours:</span>
                    <span className="text-lg font-mono font-bold text-accent">{totals.regTotal.toFixed(2)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-accent uppercase tracking-wider">Overtime Hours:</span>
                    <span className="text-lg font-mono font-bold text-accent">{totals.otTotal.toFixed(2)}</span>
                  </div>
                </div>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <Card className="border shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-bold text-accent">Employee Signature</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <RadioGroup 
            value={signatureType} 
            onValueChange={(v: any) => setSignatureType(v)}
            className="flex items-center gap-4 text-xs"
          >
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="profile" id="r1" />
              <Label htmlFor="r1">Use signature from profile</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="upload" id="r2" />
              <Label htmlFor="r2">Upload new signature</Label>
            </div>
          </RadioGroup>
          
          <div 
            onClick={() => signatureType === 'upload' && !isUploadingSignature && fileInputRef.current?.click()}
            className={cn(
              "border rounded-lg p-6 bg-muted/20 flex flex-col items-center justify-center min-h-[120px] relative border-dashed transition-all",
              signatureType === 'upload' && !isUploadingSignature && "cursor-pointer hover:bg-muted/40 hover:border-primary/50",
              isUploadingSignature && "opacity-80"
            )}
          >
            <Input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              onChange={handleSignatureFileSelect} 
              accept="image/*"
              disabled={isUploadingSignature}
            />
            
            {isUploadingSignature ? (
              <div className="flex flex-col items-center gap-2 text-primary">
                <Loader2 className="h-8 w-8 animate-spin" />
                <span className="text-xs">Uploading signature...</span>
              </div>
            ) : signatureType === 'profile' ? (
              <div className="flex flex-col items-center gap-2">
                <Image 
                  src="https://picsum.photos/seed/sig/300/100" 
                  alt="Signature" 
                  width={300} 
                  height={100} 
                  className="opacity-80 mix-blend-multiply"
                  data-ai-hint="signature"
                />
                <span className="text-[10px] font-mono text-muted-foreground uppercase">{user?.displayName}</span>
              </div>
            ) : uploadedSignatureUrl ? (
              <div className="flex flex-col items-center gap-2">
                 <Image 
                  src={uploadedSignatureUrl} 
                  alt="Uploaded Signature" 
                  width={300} 
                  height={100} 
                  className="object-contain max-h-[100px]"
                />
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="h-6 text-[10px] text-destructive mt-1"
                  onClick={(e) => {
                    e.stopPropagation();
                    setUploadedSignatureUrl(null);
                  }}
                >
                  Remove & Replace
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 text-muted-foreground">
                <Upload className="h-6 w-6" />
                <span className="text-[10px]">Click to upload handwritten signature image</span>
                <p className="text-[9px] opacity-60">Supported formats: PNG, JPG, GIF (Max 2MB)</p>
              </div>
            )}
            
            <div className="absolute bottom-2 left-2 text-[10px] text-muted-foreground italic">
              Date: {format(new Date(), 'MMM dd, yyyy')}
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex justify-end gap-3 bg-muted/10 p-4 rounded-b-lg border-t">
          <Button variant="outline" onClick={() => handleSubmit('Draft')} className="gap-2 h-9 text-xs">
            <Save className="h-4 w-4" /> Save as Draft
          </Button>
          <Button onClick={() => handleSubmit('Submitted')} className="bg-accent hover:bg-accent/90 gap-2 h-9 text-xs">
            <Send className="h-4 w-4" /> {timesheetId ? 'Update & Submit' : 'Submit'}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

export default function NewTimesheetPage() {
  return (
    <Suspense fallback={<div className="flex h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>}>
      <NewTimesheetForm />
    </Suspense>
  );
}
