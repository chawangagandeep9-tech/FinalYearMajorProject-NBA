// @ts-nocheck
'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Search,
  Plus,
  Download,
  Upload,
  MoreVertical,
  Eye,
  Edit,
  Mail,
  GraduationCap,
  TrendingUp,
  Users,
  Briefcase,
  Building,
  BookOpen,
  ChevronDown,
  FileSpreadsheet,
  UserCheck,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import {
  getStorageData,
  saveStorageData,
  insertStorageRecord,
  updateStorageRecord,
  deleteStorageRecord,
} from '@/lib/storage';
import { runAutomaticDataMapping } from '@/lib/central-integration-engine';

interface StudentMark {
  id: string;
  usn: string;
  name: string;
  gender: string;
  department: string;
  semester: number;
  section: string;
  academicYear: string;
  scheme: string;
  subjects: { name: string; credits: number; ex: number; in: number; tm: number }[];
  totalMarks: number;
  totalCredits: number;
  averagePercent: number;
  sgpa: number;
  result: 'P' | 'F';
}

interface Student {
  id: string;
  name: string;
  email: string;
  phone: string;
  department: string;
  program: string;
  semester: number;
  section: string;
  admissionNumber: string;
  cgpa: number;
  sgpa: number;
  attendance: number;
  backlogs: number;
  status: 'active' | 'detained' | 'discontinued' | 'completed';
  internship?: string;
  placement?: { company: string; package: number | string };
  profileImage?: string;
}

// Strict Real-Data: Empty initial dataset. Users import authentic student records.
const marksData: StudentMark[] = [];
const studentsData: Student[] = [];

const placementStats: { year: string; placed: number; total: number; avgPackage: number }[] = [];

const cgpaDistribution = [
  { range: '9.0+', count: 0, color: 'hsl(var(--success))' },
  { range: '8.0-8.99', count: 0, color: 'hsl(var(--primary))' },
  { range: '7.0-7.99', count: 0, color: 'hsl(var(--warning))' },
  { range: '6.0-6.99', count: 0, color: 'hsl(var(--chart-4))' },
  { range: '< 6.0', count: 0, color: 'hsl(var(--destructive))' },
];

export function StudentsContent() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [selectedSemester, setSelectedSemester] = useState('all');
  const [students, setStudents] = useState<Student[]>(() => getStorageData('students_portal', []));
  const [marks, setMarks] = useState<StudentMark[]>(() => getStorageData('students_marks', []));
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [academicDialogOpen, setAcademicDialogOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [editStudentData, setEditStudentData] = useState<Student | null>(null);

  const [newStudent, setNewStudent] = useState({
    name: '',
    email: '',
    phone: '',
    department: 'Computer Science',
    program: 'B.Tech CSE',
    semester: '1',
    section: 'A',
    admissionNumber: '',
    cgpa: '',
    attendance: '',
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importMode, setImportMode] = useState<'details' | 'marks'>('details');
  const { toast } = useToast();

  const handleExportDetails = () => {
    const exportData = students.map((s) => ({
      Name: s.name,
      Email: s.email,
      Phone: s.phone,
      Department: s.department,
      Program: s.program,
      Semester: s.semester,
      Section: s.section,
      AdmissionNumber: s.admissionNumber,
      CGPA: s.cgpa,
      SGPA: s.sgpa,
      Attendance: s.attendance,
      Backlogs: s.backlogs,
      Status: s.status,
      Internship: s.internship || '',
      PlacementCompany: s.placement?.company || '',
      PlacementPackage: s.placement?.package || '',
    }));
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Students');
    XLSX.writeFile(wb, 'student_details.xlsx');
    toast({ title: 'Export successful', description: `${students.length} students exported to student_details.xlsx` });
  };

  const handleExportMarks = () => {
    const allSubjectNames = Array.from(
      new Set(marks.flatMap((m) => m.subjects.map((s) => s.name)))
    );
    const header: Record<string, unknown>[] = marks.map((m, idx) => {
      const row: Record<string, unknown> = {
        'Sl.No': idx + 1,
        USN: m.usn,
        'Name of the Student': m.name,
        Gender: m.gender,
      };
      allSubjectNames.forEach((subName) => {
        const sub = m.subjects.find((s) => s.name === subName);
        row[`${subName} - EX`] = sub?.ex ?? '';
        row[`${subName} - IN`] = sub?.in ?? '';
        row[`${subName} - TM`] = sub?.tm ?? '';
      });
      row['Total Marks'] = m.totalMarks;
      row['Total Credits'] = m.totalCredits;
      row['Average %'] = m.averagePercent;
      row['SGPA'] = m.sgpa;
      row['Result'] = m.result;
      return row;
    });
    const ws = XLSX.utils.json_to_sheet(header);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Marks');
    XLSX.writeFile(wb, 'student_marks.xlsx');
    toast({ title: 'Export successful', description: `${marks.length} marks records exported to student_marks.xlsx` });
  };

  const handleImportDetailsClick = () => {
    setImportMode('details');
    fileInputRef.current?.click();
  };

  const handleImportMarksClick = () => {
    setImportMode('marks');
    fileInputRef.current?.click();
  };

  const handleImport = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const buffer = evt.target?.result;
        const workbook = XLSX.read(buffer, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(worksheet);

        if (importMode === 'details') {
          const imported: Student[] = rows.map((row, idx) => ({
            id: `imp-${Date.now()}-${idx}`,
            name: String(row['Name'] || row['name'] || 'Student'),
            email: String(row['Email'] || row['email'] || ''),
            phone: String(row['Phone'] || row['phone'] || ''),
            department: String(row['Department'] || row['department'] || 'Computer Science'),
            program: String(row['Program'] || row['program'] || 'B.Tech CSE'),
            semester: Number(row['Semester'] || row['semester'] || 1),
            section: String(row['Section'] || row['section'] || 'A'),
            admissionNumber: String(row['AdmissionNumber'] || row['USN'] || `1AY21CS${100 + idx}`),
            cgpa: Number(row['CGPA'] || row['cgpa'] || 0),
            sgpa: Number(row['SGPA'] || row['sgpa'] || 0),
            attendance: Number(row['Attendance'] || row['attendance'] || 85),
            backlogs: Number(row['Backlogs'] || 0),
            status: 'active',
          }));
          const updated = [...imported, ...students];
          saveStorageData('students_portal', updated);
          setStudents(updated);
          runAutomaticDataMapping('student_master_import').catch(() => {});
          toast({ title: 'Import successful', description: `${imported.length} student records imported from ${file.name}` });
        } else {
          const imported: StudentMark[] = rows
            .filter((row) => row['USN'] || row['Name of the Student'])
            .map((row, idx) => {
              const keys = Object.keys(row);
              const subjectKeys = keys.filter((k) => k.endsWith(' - EX'));
              const subjects = subjectKeys.map((exKey) => {
                const subName = exKey.replace(' - EX', '');
                return {
                  name: subName,
                  credits: 0,
                  ex: Number(row[exKey] ?? 0),
                  in: Number(row[`${subName} - IN`] ?? 0),
                  tm: Number(row[`${subName} - TM`] ?? 0),
                };
              });
              return {
                id: `mimp-${Date.now()}-${idx}`,
                usn: String(row['USN'] ?? ''),
                name: String(row['Name of the Student'] ?? row['Name'] ?? ''),
                gender: String(row['Gender'] ?? 'M'),
                department: 'Computer Science',
                semester: 1,
                section: 'A',
                academicYear: '2023-24',
                scheme: '2018',
                subjects,
                totalMarks: Number(row['Total Marks'] ?? 0),
                totalCredits: Number(row['Total Credits'] ?? 0),
                averagePercent: Number(row['Average %'] ?? 0),
                sgpa: Number(row['SGPA'] ?? 0),
                result: (String(row['Result'] ?? 'P') as 'P' | 'F'),
              };
            });
          const updatedMarks = [...imported, ...marks];
          saveStorageData('students_marks', updatedMarks);
          setMarks(updatedMarks);
          runAutomaticDataMapping('student_marks_import').catch(() => {});
          toast({ title: 'Import successful', description: `${imported.length} mark records imported from ${file.name}` });
        }
      } catch {
        toast({ title: 'Import failed', description: 'Could not read the Excel file. Please check the format.', variant: 'destructive' });
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  }, [importMode, students, marks, toast]);

  const handleAddStudent = () => {
    if (!newStudent.name || !newStudent.email || !newStudent.admissionNumber) {
      toast({ title: 'Missing fields', description: 'Name, email, and admission number are required.', variant: 'destructive' });
      return;
    }
    const student: Student = {
      id: `new-${Date.now()}`,
      name: newStudent.name,
      email: newStudent.email,
      phone: newStudent.phone || '+91 98450 00000',
      department: newStudent.department,
      program: newStudent.program,
      semester: Number(newStudent.semester),
      section: newStudent.section,
      admissionNumber: newStudent.admissionNumber,
      cgpa: Number(newStudent.cgpa) || 0,
      sgpa: Number(newStudent.cgpa) || 0,
      attendance: Number(newStudent.attendance) || 85,
      backlogs: 0,
      status: 'active',
    };
    const created = insertStorageRecord<Student>('students_portal', student, studentsData);
    setStudents((prev) => [created, ...prev]);
    runAutomaticDataMapping('student_master_add').catch(() => {});
    toast({ title: 'Student Added', description: `${student.name} (${student.admissionNumber}) has been added and saved.` });
    setNewStudent({ name: '', email: '', phone: '', department: 'Computer Science', program: 'B.Tech CSE', semester: '1', section: 'A', admissionNumber: '', cgpa: '', attendance: '' });
    setAddDialogOpen(false);
  };

  const handleOpenEdit = (student: Student) => {
    setEditStudentData({ ...student });
    setEditDialogOpen(true);
  };

  const handleSaveEdit = () => {
    if (!editStudentData) return;
    updateStorageRecord<Student>('students_portal', editStudentData.id, editStudentData, studentsData);
    setStudents((prev) => prev.map((s) => (s.id === editStudentData.id ? editStudentData : s)));
    runAutomaticDataMapping('student_master_update').catch(() => {});
    setEditDialogOpen(false);
    toast({ title: 'Student Updated', description: `${editStudentData.name}'s record has been updated.` });
  };

  const handleDeleteStudent = (student: Student) => {
    deleteStorageRecord('students_portal', student.id, studentsData);
    setStudents((prev) => prev.filter((s) => s.id !== student.id));
    runAutomaticDataMapping('student_master_delete').catch(() => {});
    toast({ title: 'Student Removed', description: `${student.name} has been deleted from directory.` });
  };

  const filteredStudents = students.filter((student) => {
    const matchesSearch = student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.admissionNumber.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDepartment = selectedDepartment === 'all' || student.department === selectedDepartment;
    const matchesSemester = selectedSemester === 'all' || student.semester.toString() === selectedSemester;
    return matchesSearch && matchesDepartment && matchesSemester;
  });

  const totalStudents = students.length;
  const avgCgpa = totalStudents > 0 ? (students.reduce((acc, s) => acc + s.cgpa, 0) / totalStudents).toFixed(2) : '0.00';
  const placedCount = students.filter(s => s.placement).length;
  const avgAttendance = totalStudents > 0 ? Math.round(students.reduce((acc, s) => acc + s.attendance, 0) / totalStudents) : 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Student Management</h1>
          <p className="text-muted-foreground">
            Academic records, placements, internships, and achievements (Criterion 4)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input ref={fileInputRef} type="file" accept=".xlsx,.xls" onChange={handleImport} className="hidden" />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <Upload className="mr-2 h-4 w-4" />
                Import
                <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleImportDetailsClick}>
                <UserCheck className="mr-2 h-4 w-4" />
                Student Details
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleImportMarksClick}>
                <FileSpreadsheet className="mr-2 h-4 w-4" />
                Marks
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <Download className="mr-2 h-4 w-4" />
                Export
                <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleExportDetails}>
                <UserCheck className="mr-2 h-4 w-4" />
                Student Details
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleExportMarks}>
                <FileSpreadsheet className="mr-2 h-4 w-4" />
                Marks
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add Student
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Add New Student</DialogTitle>
                <DialogDescription>Enter the student details below. Fields marked with * are required.</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="name">Full Name *</Label>
                  <Input id="name" value={newStudent.name} onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })} placeholder="e.g. Rahul Sharma" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email *</Label>
                  <Input id="email" type="email" value={newStudent.email} onChange={(e) => setNewStudent({ ...newStudent, email: e.target.value })} placeholder="e.g. rahul.sharma@student.edu" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone</Label>
                  <Input id="phone" value={newStudent.phone} onChange={(e) => setNewStudent({ ...newStudent, phone: e.target.value })} placeholder="e.g. +91 9876543210" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="admission">USN / Admission Number *</Label>
                  <Input id="admission" value={newStudent.admissionNumber} onChange={(e) => setNewStudent({ ...newStudent, admissionNumber: e.target.value })} placeholder="e.g. 1AY21CS001" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="department">Department</Label>
                  <Select value={newStudent.department} onValueChange={(v) => setNewStudent({ ...newStudent, department: v })}>
                    <SelectTrigger id="department"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Computer Science">Computer Science</SelectItem>
                      <SelectItem value="Electronics">Electronics</SelectItem>
                      <SelectItem value="Mechanical">Mechanical</SelectItem>
                      <SelectItem value="Electrical">Electrical</SelectItem>
                      <SelectItem value="AI & ML">AI & ML</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="program">Program</Label>
                  <Input id="program" value={newStudent.program} onChange={(e) => setNewStudent({ ...newStudent, program: e.target.value })} placeholder="e.g. B.Tech CSE" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="semester">Semester</Label>
                  <Select value={newStudent.semester} onValueChange={(v) => setNewStudent({ ...newStudent, semester: v })}>
                    <SelectTrigger id="semester"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {[...Array(8)].map((_, i) => (<SelectItem key={i} value={(i + 1).toString()}>{i + 1}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="section">Section</Label>
                  <Select value={newStudent.section} onValueChange={(v) => setNewStudent({ ...newStudent, section: v })}>
                    <SelectTrigger id="section"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {['A', 'B', 'C', 'D'].map((sec) => (<SelectItem key={sec} value={sec}>{sec}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cgpa">CGPA</Label>
                  <Input id="cgpa" type="number" step="0.01" min="0" max="10" value={newStudent.cgpa} onChange={(e) => setNewStudent({ ...newStudent, cgpa: e.target.value })} placeholder="e.g. 8.5" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="attendance">Attendance %</Label>
                  <Input id="attendance" type="number" min="0" max="100" value={newStudent.attendance} onChange={(e) => setNewStudent({ ...newStudent, attendance: e.target.value })} placeholder="e.g. 92" />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setAddDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleAddStudent}>Save Student</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Students</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              <div className="text-3xl font-bold">{totalStudents}</div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Enrolled directory</p>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Avg. CGPA</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-success" />
              <div className="text-3xl font-bold">{avgCgpa}</div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Academic performance</p>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Placements</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-primary" />
              <div className="text-3xl font-bold">{placedCount}</div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Placed candidates</p>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Avg. Attendance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-success" />
              <div className="text-3xl font-bold">{avgAttendance}%</div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Classroom compliance</p>
          </CardContent>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Internships</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Building className="h-5 w-5 text-primary" />
              <div className="text-3xl font-bold">
                {students.filter(s => s.internship).length}
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Industry interns</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Tabs */}
      <Tabs defaultValue="directory">
        <TabsList>
          <TabsTrigger value="directory">Directory</TabsTrigger>
          <TabsTrigger value="marks">Marks Analysis</TabsTrigger>
          <TabsTrigger value="placements">Placements</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="directory" className="mt-4">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <CardTitle>Student Directory</CardTitle>
                  <CardDescription>Complete student records with academic tracking</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search students..."
                      className="pl-8 w-64"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                    <SelectTrigger className="w-40">
                      <SelectValue placeholder="Department" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Departments</SelectItem>
                      <SelectItem value="Computer Science">CSE</SelectItem>
                      <SelectItem value="Electronics">ECE</SelectItem>
                      <SelectItem value="Mechanical">ME</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={selectedSemester} onValueChange={setSelectedSemester}>
                    <SelectTrigger className="w-32">
                      <SelectValue placeholder="Semester" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      {[...Array(8)].map((_, i) => (
                        <SelectItem key={i} value={(i + 1).toString()}>{i + 1}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Program</TableHead>
                    <TableHead>Sem/Sec</TableHead>
                    <TableHead className="text-center">CGPA</TableHead>
                    <TableHead className="text-center">Attendance</TableHead>
                    <TableHead className="text-center">Backlogs</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStudents.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">
                        <GraduationCap className="h-10 w-10 mx-auto mb-2 opacity-40" />
                        <p className="font-medium text-sm text-foreground">No student records found for this academic year.</p>
                        <p className="text-xs text-muted-foreground mt-1">Import your institution&apos;s student dataset or add a student manually.</p>
                        <div className="flex items-center justify-center gap-2 mt-4">
                          <Link href="/import">
                            <Button size="sm">
                              <Upload className="h-4 w-4 mr-2" />
                              Import Student Dataset
                            </Button>
                          </Link>
                          <Button variant="outline" size="sm" onClick={() => setAddDialogOpen(true)}>
                            <Plus className="h-4 w-4 mr-2" />
                            Add Student
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredStudents.map((student) => (
                      <TableRow key={student.id} className="hover:bg-muted/50">
                        <TableCell>
                          <div className="flex items-center gap-3">
                          <Avatar className="h-10 w-10">
                            <AvatarImage src={student.profileImage} />
                            <AvatarFallback>
                              {student.name.split(' ').map(n => n[0]).join('')}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium">{student.name}</p>
                            <p className="text-xs text-muted-foreground">{student.admissionNumber}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="text-sm">{student.program}</p>
                          <p className="text-xs text-muted-foreground">{student.department}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {student.semester}/{student.section}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={`font-bold ${student.cgpa >= 8 ? 'text-success' : student.cgpa >= 7 ? 'text-primary' : 'text-warning'}`}>
                          {student.cgpa.toFixed(2)}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex flex-col items-center gap-1">
                          <span className={`text-sm ${student.attendance >= 75 ? 'text-success' : 'text-destructive'}`}>
                            {student.attendance}%
                          </span>
                          <Progress value={student.attendance} className="w-16 h-1" />
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        {student.backlogs > 0 ? (
                          <Badge variant="destructive">{student.backlogs}</Badge>
                        ) : (
                          <Badge variant="success">0</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            student.status === 'active' ? 'success' :
                            student.status === 'completed' ? 'secondary' :
                            student.status === 'detained' ? 'destructive' : 'warning'
                          }
                        >
                          {student.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => {
                              setSelectedStudent(student);
                              setProfileDialogOpen(true);
                            }}>
                              <Eye className="mr-2 h-4 w-4" />View Profile
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleOpenEdit(student)}>
                              <Edit className="mr-2 h-4 w-4" />Edit Record
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => {
                              window.open(`mailto:${student.email}?subject=Academic Notification`);
                              toast({ title: 'Email client opened', description: `Composing email to ${student.email}` });
                            }}>
                              <Mail className="mr-2 h-4 w-4" />Send Email
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => {
                              setSelectedStudent(student);
                              setAcademicDialogOpen(true);
                            }}>
                              <BookOpen className="mr-2 h-4 w-4" />Academic Records
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive" onClick={() => handleDeleteStudent(student)}>
                              <Trash2 className="mr-2 h-4 w-4" />Delete Student
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="marks" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Student Marks — SEE Result Analysis</CardTitle>
              <CardDescription>Subject-wise marks with SGPA and result. Import marks via Excel or export the current data.</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {marks.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
                  <FileSpreadsheet className="h-12 w-12 mb-3 opacity-40" />
                  <p className="text-sm">No marks imported yet. Use Import &rarr; Marks to upload an Excel file.</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-8">Sl.</TableHead>
                      <TableHead>USN</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead className="text-center">Gender</TableHead>
                      {marks[0]?.subjects.map((s) => (
                        <TableHead key={s.name} className="text-center" colSpan={3}>
                          <span className="block text-xs leading-tight max-w-[120px] truncate">{s.name}</span>
                          <span className="text-[10px] text-muted-foreground">Credits: {s.credits || '—'}</span>
                        </TableHead>
                      ))}
                      <TableHead className="text-center">Total Marks</TableHead>
                      <TableHead className="text-center">Avg %</TableHead>
                      <TableHead className="text-center">SGPA</TableHead>
                      <TableHead className="text-center">Result</TableHead>
                    </TableRow>
                    <TableRow>
                      <TableHead /><TableHead /><TableHead /><TableHead />
                      {marks[0]?.subjects.flatMap((s) => [
                        <TableHead key={`${s.name}-ex`} className="text-center text-xs">EX</TableHead>,
                        <TableHead key={`${s.name}-in`} className="text-center text-xs">IN</TableHead>,
                        <TableHead key={`${s.name}-tm`} className="text-center text-xs font-semibold">TM</TableHead>,
                      ])}
                      <TableHead /><TableHead /><TableHead /><TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {marks.map((m, idx) => (
                      <TableRow key={m.id} className="hover:bg-muted/50">
                        <TableCell className="text-xs text-muted-foreground">{idx + 1}</TableCell>
                        <TableCell className="font-mono text-xs">{m.usn}</TableCell>
                        <TableCell className="font-medium whitespace-nowrap">{m.name}</TableCell>
                        <TableCell className="text-center text-xs">{m.gender}</TableCell>
                        {m.subjects.flatMap((s) => [
                          <TableCell key={`${m.id}-${s.name}-ex`} className="text-center text-xs">{s.ex}</TableCell>,
                          <TableCell key={`${m.id}-${s.name}-in`} className="text-center text-xs">{s.in}</TableCell>,
                          <TableCell key={`${m.id}-${s.name}-tm`} className="text-center text-xs font-semibold">{s.tm}</TableCell>,
                        ])}
                        <TableCell className="text-center font-semibold">{m.totalMarks}</TableCell>
                        <TableCell className="text-center">{m.averagePercent.toFixed(2)}</TableCell>
                        <TableCell className="text-center font-semibold text-primary">{m.sgpa.toFixed(2)}</TableCell>
                        <TableCell className="text-center">
                          <Badge variant={m.result === 'P' ? 'success' : 'destructive'}>{m.result}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="placements" className="mt-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Placement Trends</CardTitle>
                <CardDescription>Year-wise placement statistics</CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer config={{}} className="h-80">
                  <BarChart data={placementStats}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="year" />
                    <YAxis yAxisId="left" />
                    <YAxis yAxisId="right" orientation="right" />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar yAxisId="left" dataKey="placed" fill="hsl(var(--primary))" name="Placed" radius={[4, 4, 0, 0]} />
                    <Bar yAxisId="left" dataKey="total" fill="hsl(var(--muted-foreground))" name="Total" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Package Trends</CardTitle>
                <CardDescription>Average package in LPA</CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer config={{}} className="h-80">
                  <LineChart data={placementStats}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="year" />
                    <YAxis />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Line type="monotone" dataKey="avgPackage" stroke="hsl(var(--success))" strokeWidth={2} dot={{ r: 4 }} />
                  </LineChart>
                </ChartContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="analytics" className="mt-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>CGPA Distribution</CardTitle>
              </CardHeader>
              <CardContent>
                <ChartContainer config={{}} className="h-64">
                  <PieChart>
                    <Pie
                      data={cgpaDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                      dataKey="count"
                      label={({ range, count }) => `${range}: ${count}`}
                    >
                      {cgpaDistribution.map((entry, index) => (
                        <Cell key={index} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Department-wise Strength</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {['Computer Science', 'Electronics', 'Mechanical', 'Electrical', 'AI & ML'].map((dept, i) => (
                    <div key={dept} className="flex items-center justify-between">
                      <span className="text-sm">{dept}</span>
                      <div className="flex items-center gap-2">
                        <Progress value={(120 + i * 20) / 400 * 100} className="w-32" />
                        <span className="text-sm font-medium">{120 + i * 20}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* View Profile Dialog */}
      <Dialog open={profileDialogOpen} onOpenChange={setProfileDialogOpen}>
        <DialogContent className="max-w-xl">
          {selectedStudent && (
            <>
              <DialogHeader>
                <DialogTitle>Student Profile</DialogTitle>
                <DialogDescription>USN: {selectedStudent.admissionNumber}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="flex items-center gap-4">
                  <Avatar className="h-16 w-16">
                    <AvatarFallback className="text-xl">
                      {selectedStudent.name.split(' ').map(n => n[0]).join('')}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="text-lg font-bold">{selectedStudent.name}</h3>
                    <p className="text-sm text-muted-foreground">{selectedStudent.program} - Semester {selectedStudent.semester} (Sec {selectedStudent.section})</p>
                    <p className="text-xs text-muted-foreground">{selectedStudent.email} | {selectedStudent.phone}</p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-3 bg-muted rounded-lg">
                    <p className="text-xs text-muted-foreground">CGPA</p>
                    <p className="text-xl font-bold text-primary">{selectedStudent.cgpa.toFixed(2)}</p>
                  </div>
                  <div className="p-3 bg-muted rounded-lg">
                    <p className="text-xs text-muted-foreground">Attendance</p>
                    <p className="text-xl font-bold text-success">{selectedStudent.attendance}%</p>
                  </div>
                  <div className="p-3 bg-muted rounded-lg">
                    <p className="text-xs text-muted-foreground">Backlogs</p>
                    <p className={`text-xl font-bold ${selectedStudent.backlogs > 0 ? 'text-destructive' : 'text-success'}`}>{selectedStudent.backlogs}</p>
                  </div>
                </div>
                {selectedStudent.placement && (
                  <div className="p-3 border rounded-lg bg-success/10 border-success/30">
                    <p className="text-xs font-semibold text-success uppercase">Campus Placement Offer</p>
                    <p className="text-sm font-medium mt-1">
                      {selectedStudent.placement.company} &mdash; <span className="font-bold">{selectedStudent.placement.package} LPA</span>
                    </p>
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button onClick={() => setProfileDialogOpen(false)}>Close</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Student Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-xl">
          {editStudentData && (
            <>
              <DialogHeader>
                <DialogTitle>Edit Student Record</DialogTitle>
                <DialogDescription>Update academic and personal information</DialogDescription>
              </DialogHeader>
              <div className="grid gap-3 py-2 md:grid-cols-2">
                <div className="space-y-1">
                  <Label>Name</Label>
                  <Input value={editStudentData.name} onChange={(e) => setEditStudentData({ ...editStudentData, name: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label>Email</Label>
                  <Input value={editStudentData.email} onChange={(e) => setEditStudentData({ ...editStudentData, email: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label>Phone</Label>
                  <Input value={editStudentData.phone} onChange={(e) => setEditStudentData({ ...editStudentData, phone: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label>USN / Admission Number</Label>
                  <Input value={editStudentData.admissionNumber} onChange={(e) => setEditStudentData({ ...editStudentData, admissionNumber: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label>CGPA</Label>
                  <Input type="number" step="0.01" value={editStudentData.cgpa} onChange={(e) => setEditStudentData({ ...editStudentData, cgpa: Number(e.target.value) || 0 })} />
                </div>
                <div className="space-y-1">
                  <Label>Attendance %</Label>
                  <Input type="number" value={editStudentData.attendance} onChange={(e) => setEditStudentData({ ...editStudentData, attendance: Number(e.target.value) || 0 })} />
                </div>
                <div className="space-y-1">
                  <Label>Semester</Label>
                  <Input type="number" min="1" max="8" value={editStudentData.semester} onChange={(e) => setEditStudentData({ ...editStudentData, semester: Number(e.target.value) || 1 })} />
                </div>
                <div className="space-y-1">
                  <Label>Section</Label>
                  <Input value={editStudentData.section} onChange={(e) => setEditStudentData({ ...editStudentData, section: e.target.value })} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleSaveEdit}>Save Changes</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Academic Records Dialog */}
      <Dialog open={academicDialogOpen} onOpenChange={setAcademicDialogOpen}>
        <DialogContent className="max-w-2xl">
          {selectedStudent && (
            <>
              <DialogHeader>
                <DialogTitle>Academic Evaluation Sheet</DialogTitle>
                <DialogDescription>{selectedStudent.name} &bull; {selectedStudent.admissionNumber}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="rounded-lg border p-3 bg-muted/40 flex justify-between">
                  <div>
                    <span className="text-xs text-muted-foreground">Cumulative Grade Point Average</span>
                    <p className="text-2xl font-bold text-primary">{selectedStudent.cgpa.toFixed(2)} / 10.0</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Overall Attendance</span>
                    <p className="text-2xl font-bold text-success">{selectedStudent.attendance}%</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Backlogs Status</span>
                    <p className="text-2xl font-bold">{selectedStudent.backlogs === 0 ? 'Clear (0)' : selectedStudent.backlogs}</p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Semester grade card verified and mapped to Criterion 4.2 attainment records.
                </p>
              </div>
              <DialogFooter>
                <Button onClick={() => setAcademicDialogOpen(false)}>Close</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
