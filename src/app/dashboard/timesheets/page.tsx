"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  PlusCircle, 
  Search, 
  Eye, 
  FileEdit, 
  Download, 
  Bell, 
  CheckCircle2,
  Clock,
  AlertCircle,
  DatabaseZap,
  ChevronLeft,
  ChevronRight,
  XCircle,
  CheckCircle,
  Loader2,
  CalendarDays
} from 'lucide-react';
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
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useUser, useFirestore, useCollection, useMemoFirebase } from "@/firebase";
import { collection, query, orderBy, serverTimestamp } from 'firebase/firestore';
import { format, subWeeks, subMonths, startOfWeek, endOfWeek, isAfter, addDays } from 'date-fns';
import { addDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useToast } from '@/hooks/use-toast';
import { cn } from "@/lib/utils";

type TimesheetStatus = 'Draft' | 'Submitted' | 'Approved' | 'Rejected' | 'Accepted';

type Timesheet = {
  id: string;
  weekStartDate: string;
  weekEndDate: string;
  totalRegularHours: number;
  totalOvertimeHours?: number;
  status: TimesheetStatus;
  createdAt: any;
  entries?: any[];
};

const RECORDS_PER_PAGE = 10;

export default function TimesheetsPage() {
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [timeRange, setTimeRange] = useState<string>('1y');
  const [currentPage, setCurrentPage] = useState(1);
  
  const [viewingTimesheet, setViewingTimesheet] = useState<Timesheet | null>(null);

  const timesheetsRef = useMemoFirebase(
    () => (user ? collection(firestore, 'users', user.uid, 'timesheets') : null),
    [user, firestore]
  );
  
  const timesheetsQuery = useMemoFirebase(
    () => (timesheetsRef ? query(timesheetsRef, orderBy('weekStartDate', 'desc')) : null),
    [timesheetsRef]
  );

  const { data: rawTimesheets, isLoading } = useCollection<Timesheet>(timesheetsQuery);

  const filteredTimesheets = React.useMemo(() => {
    if (!rawTimesheets) return [];
    
    return rawTimesheets.filter(ts => {
      const matchesSearch = searchTerm === '' || 
        ts.weekStartDate.includes(searchTerm) || 
        ts.status.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesStatus = statusFilter === 'all' || ts.status === statusFilter;
      
      let matchesTime = true;
      const startDate = new Date(ts.weekStartDate);
      const now = new Date();
      
      if (timeRange === '30d') {
        matchesTime = isAfter(startDate, subMonths(now, 1));
      } else if (timeRange === '3m') {
        matchesTime = isAfter(startDate, subMonths(now, 3));
      } else if (timeRange === '6m') {
        matchesTime = isAfter(startDate, subMonths(now, 6));
      } else if (timeRange === '1y') {
        matchesTime = isAfter(startDate, subMonths(now, 12));
      }
      
      return matchesSearch && matchesStatus && matchesTime;
    });
  }, [rawTimesheets, searchTerm, statusFilter, timeRange]);

  const totalPages = Math.ceil(filteredTimesheets.length / RECORDS_PER_PAGE);
  const pagedTimesheets = filteredTimesheets.slice(
    (currentPage - 1) * RECORDS_PER_PAGE,
    currentPage * RECORDS_PER_PAGE
  );

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
    }
  };

  const getStatusBadge = (status: TimesheetStatus) => {
    switch (status) {
      case 'Accepted':
        return <Badge className="bg-green-600 hover:bg-green-700 gap-1"><CheckCircle className="h-3 w-3" /> Accepted</Badge>;
      case 'Approved':
        return <Badge className="bg-emerald-500 hover:bg-emerald-600 gap-1"><CheckCircle2 className="h-3 w-3" /> Approved</Badge>;
      case 'Submitted':
        return <Badge className="bg-blue-500 hover:bg-blue-600 gap-1"><Clock className="h-3 w-3" /> Submitted</Badge>;
      case 'Rejected':
        return <Badge variant="destructive" className="gap-1"><XCircle className="h-3 w-3" /> Rejected</Badge>;
      case 'Draft':
        return <Badge variant="secondary" className="gap-1"><FileEdit className="h-3 w-3" /> Draft</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const formatHours = (hours: any) => {
    const val = typeof hours === 'number' ? hours : 0;
    const hh = Math.floor(val);
    const mm = Math.round((val - hh) * 60);
    return `${hh}:${mm.toString().padStart(2, '0')}`;
  };

  const handleDownloadCSV = (ts: Timesheet) => {
    if (!ts.entries || ts.entries.length === 0) {
      toast({
        variant: "destructive",
        title: "Download Failed",
        description: "No detailed entries found for this timesheet.",
      });
      return;
    }

    const headers = ["Day", "Date", "Reg In 1", "Reg Out 1", "Reg In 2", "Reg Out 2", "Holiday", "Leave", "OT In", "OT Out", "Reason"];
    const rows = ts.entries.map((e: any) => [
      e.day, e.date, e.regularTimeIn1, e.regularTimeOut1, e.regularTimeIn2, e.regularTimeOut2, e.holidayHours, e.leaveHours, e.overtimeIn, e.overtimeOut, `"${e.reason || ''}"`
    ]);
    
    const csvContent = [
      headers.join(","),
      ...rows.map(r => r.join(","))
    ].join("\n");
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `IT_Log_${ts.weekStartDate}_to_${ts.weekEndDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
      title: "File Ready",
      description: "Timesheet exported as CSV (Excel compatible).",
    });
  };

  const handleSeedData = () => {
    if (!user || !timesheetsRef) return;

    const statuses: TimesheetStatus[] = ['Draft', 'Submitted', 'Approved', 'Rejected', 'Accepted'];
    const now = new Date();

    for (let i = 0; i < 30; i++) {
      const weekDate = subWeeks(now, i + 1);
      const start = startOfWeek(weekDate, { weekStartsOn: 1 });
      const end = endOfWeek(weekDate, { weekStartsOn: 1 });
      
      const randomStatus = statuses[Math.floor(Math.random() * statuses.length)];
      const regHours = 35 + Math.random() * 5; 
      const otHours = Math.random() * 5;

      const entries = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day, idx) => ({
        day,
        date: format(addDays(start, idx), 'yyyy-MM-dd'),
        regularTimeIn1: '09:00',
        regularTimeOut1: '13:00',
        regularTimeIn2: '14:00',
        regularTimeOut2: '18:00',
        holidayHours: 0,
        leaveHours: 0,
        overtimeIn: '',
        overtimeOut: '',
        reason: idx < 5 ? `Maintenance - Ticket #${Math.floor(Math.random() * 9000) + 1000}` : ''
      }));

      addDocumentNonBlocking(timesheetsRef, {
        weekStartDate: format(start, 'yyyy-MM-dd'),
        weekEndDate: format(end, 'yyyy-MM-dd'),
        totalRegularHours: regHours,
        totalOvertimeHours: otHours,
        status: randomStatus,
        entries,
        createdAt: serverTimestamp(),
      });
    }

    toast({
      title: "Data Seeded",
      description: "30 detailed sample logs have been added.",
    });
  };

  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, timeRange]);

  return (
    <div className="flex-1 space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">IT Service Logs</h1>
          <p className="text-muted-foreground text-sm">Review, filter, and manage your weekly submissions.</p>
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <Button variant="outline" size="sm" className="gap-2 flex-1 sm:flex-none" onClick={handleSeedData}>
            <DatabaseZap className="h-4 w-4" />
            Seed Data
          </Button>
          <Button asChild className="gap-2 flex-1 sm:flex-none">
            <Link href="/dashboard/timesheets/new">
              <PlusCircle className="h-4 w-4" />
              New Log
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-primary/5 border-primary/10">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-bold uppercase tracking-wider">Total Submissions</CardDescription>
            <CardTitle className="text-2xl">{rawTimesheets?.length || 0}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="bg-green-500/5 border-green-500/10">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-bold uppercase tracking-wider">Accepted</CardDescription>
            <CardTitle className="text-2xl text-green-600">{rawTimesheets?.filter(t => t.status === 'Accepted').length || 0}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="bg-blue-500/5 border-blue-500/10">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-bold uppercase tracking-wider">Pending Review</CardDescription>
            <CardTitle className="text-2xl text-blue-600">{rawTimesheets?.filter(t => t.status === 'Submitted').length || 0}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="flex flex-col lg:flex-row gap-4 items-end">
        <div className="flex-1 grid w-full items-center gap-1.5">
          <Label className="text-xs font-semibold text-muted-foreground uppercase">Keyword Search</Label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Search by date..." 
              className="pl-10 h-10" 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
        
        <div className="flex w-full lg:w-auto gap-4">
          <div className="flex-1 lg:w-48 grid items-center gap-1.5">
            <Label className="text-xs font-semibold text-muted-foreground uppercase">Status</Label>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-10">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="Draft">Draft</SelectItem>
                <SelectItem value="Submitted">Submitted</SelectItem>
                <SelectItem value="Approved">Approved</SelectItem>
                <SelectItem value="Accepted">Accepted</SelectItem>
                <SelectItem value="Rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex-1 lg:w-48 grid items-center gap-1.5">
            <Label className="text-xs font-semibold text-muted-foreground uppercase">Time Range</Label>
            <Select value={timeRange} onValueChange={setTimeRange}>
              <SelectTrigger className="h-10">
                <SelectValue placeholder="Time Range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Time</SelectItem>
                <SelectItem value="30d">Last 30 Days</SelectItem>
                <SelectItem value="3m">Last 3 Months</SelectItem>
                <SelectItem value="6m">Last 6 Months</SelectItem>
                <SelectItem value="1y">Last 1 Year</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <Card className="border-none shadow-xl overflow-hidden rounded-xl">
        <CardHeader className="bg-primary px-6 py-4 flex flex-row items-center justify-between space-y-0">
          <div className="flex items-center gap-3">
            <Clock className="h-5 w-5 text-primary-foreground" />
            <CardTitle className="text-lg text-primary-foreground font-semibold tracking-tight">Recent Activity</CardTitle>
          </div>
          <Badge variant="secondary" className="bg-white/20 text-white border-none hover:bg-white/30">
            {filteredTimesheets.length} Results
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading && <div className="p-12 text-center text-muted-foreground flex flex-col items-center gap-2">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <span>Loading workspace logs...</span>
          </div>}
          {!isLoading && filteredTimesheets.length === 0 && (
            <div className="p-16 text-center text-muted-foreground flex flex-col items-center">
                <div className="bg-muted p-4 rounded-full mb-4">
                  <AlertCircle className="h-10 w-10 opacity-20" />
                </div>
                <h3 className="text-lg font-semibold text-foreground">No matches found</h3>
                <p className="max-w-xs mx-auto mt-2 text-sm">Try adjusting your filters or search terms.</p>
            </div>
          )}
          {!isLoading && filteredTimesheets.length > 0 && (
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow className="hover:bg-transparent border-none">
                  <TableHead className="py-4 font-bold text-xs uppercase tracking-wider pl-6">Week Period</TableHead>
                  <TableHead className="py-4 font-bold text-xs uppercase tracking-wider text-center">Total Hours</TableHead>
                  <TableHead className="py-4 font-bold text-xs uppercase tracking-wider text-center">Status</TableHead>
                  <TableHead className="py-4 font-bold text-xs uppercase tracking-wider text-right pr-6">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedTimesheets.map((ts) => (
                  <TableRow key={ts.id} className="hover:bg-muted/30 border-b group transition-colors">
                    <TableCell className="font-semibold py-6 pl-6">
                      <div className="flex flex-col">
                        <span className="text-sm">{format(new Date(ts.weekStartDate), 'MMM dd, yyyy')}</span>
                        <span className="text-[10px] text-muted-foreground flex items-center gap-1 uppercase font-bold tracking-tighter">
                          TO {format(new Date(ts.weekEndDate), 'MMM dd, yyyy')}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="w-32 text-center">
                      <div className="inline-flex items-center justify-center h-9 px-3 rounded-md bg-muted font-mono font-bold text-sm text-primary">
                        {formatHours((ts.totalRegularHours || 0) + (ts.totalOvertimeHours || 0))}
                      </div>
                    </TableCell>
                    <TableCell className="w-32 text-center">
                      {getStatusBadge(ts.status)}
                    </TableCell>
                    <TableCell className="w-48 text-right pr-6">
                      <div className="flex justify-end gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8 hover:bg-primary/10 hover:text-primary"
                          onClick={() => setViewingTimesheet(ts)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button asChild variant="ghost" size="icon" className="h-8 w-8 hover:bg-blue-500/10 hover:text-blue-600">
                          <Link href={`/dashboard/timesheets/new?id=${ts.id}`}>
                            <FileEdit className="h-4 w-4" />
                          </Link>
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8 hover:bg-green-500/10 hover:text-green-600"
                          onClick={() => handleDownloadCSV(ts)}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-orange-500/10 hover:text-orange-600"><Bell className="h-4 w-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      
      {!isLoading && filteredTimesheets.length > 0 && (
        <div className="flex items-center justify-between px-2">
          <p className="text-xs text-muted-foreground">
            Displaying {pagedTimesheets.length} of {filteredTimesheets.length} results (Page {currentPage} of {totalPages})
          </p>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              className="h-8 w-8 p-0" 
              disabled={currentPage === 1}
              onClick={() => handlePageChange(currentPage - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-xs font-medium">Page {currentPage}</span>
            <Button 
              variant="outline" 
              size="sm" 
              className="h-8 w-8 p-0" 
              disabled={currentPage === totalPages}
              onClick={() => handlePageChange(currentPage + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Details View Dialog */}
      <Dialog open={!!viewingTimesheet} onOpenChange={(open) => !open && setViewingTimesheet(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-primary" />
              Timesheet Details: {viewingTimesheet && format(new Date(viewingTimesheet.weekStartDate), 'MMM dd')} - {viewingTimesheet && format(new Date(viewingTimesheet.weekEndDate), 'MMM dd, yyyy')}
            </DialogTitle>
            <DialogDescription>
              A breakdown of regular and overtime hours for the selected IT service period.
            </DialogDescription>
          </DialogHeader>
          
          {viewingTimesheet && (
            <div className="space-y-6 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-muted/50 border">
                  <span className="text-xs font-bold text-muted-foreground uppercase">Status</span>
                  <div className="mt-1">{getStatusBadge(viewingTimesheet.status)}</div>
                </div>
                <div className="p-4 rounded-lg bg-muted/50 border">
                  <span className="text-xs font-bold text-muted-foreground uppercase">Total Weekly Hours</span>
                  <div className="text-xl font-bold text-primary">{formatHours((viewingTimesheet.totalRegularHours || 0) + (viewingTimesheet.totalOvertimeHours || 0))}</div>
                </div>
              </div>

              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Day</TableHead>
                      <TableHead>Reg Shift 1</TableHead>
                      <TableHead>Reg Shift 2</TableHead>
                      <TableHead>Holiday/Leave</TableHead>
                      <TableHead>OT Shift</TableHead>
                      <TableHead>Reason</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {viewingTimesheet.entries?.map((e: any, idx: number) => (
                      <TableRow key={idx}>
                        <TableCell className="font-medium text-xs">{e.day}</TableCell>
                        <TableCell className="text-xs">{e.regularTimeIn1} - {e.regularTimeOut1}</TableCell>
                        <TableCell className="text-xs">{e.regularTimeIn2} - {e.regularTimeOut2}</TableCell>
                        <TableCell className="text-xs">H: {e.holidayHours} / L: {e.leaveHours}</TableCell>
                        <TableCell className="text-xs">{e.overtimeIn ? `${e.overtimeIn} - ${e.overtimeOut}` : '-'}</TableCell>
                        <TableCell className="text-[10px] text-muted-foreground italic max-w-[150px] truncate">{e.reason || '-'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => viewingTimesheet && handleDownloadCSV(viewingTimesheet)}>
              <Download className="mr-2 h-4 w-4" /> Download CSV
            </Button>
            <Button onClick={() => setViewingTimesheet(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Label({ children, className }: { children: React.ReactNode; className?: string }) {
  return <label className={cn("text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70", className)}>{children}</label>;
}
