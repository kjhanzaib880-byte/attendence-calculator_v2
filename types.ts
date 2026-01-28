
export interface AttendanceLog {
  id: string;
  department: string;
  employeeName: string;
  employeeId: string;
  dateTime: Date;
}

export interface ShiftConfig {
  startTime: string; // HH:mm (24h)
  endTime: string;   // HH:mm (24h)
  gracePeriodMinutes: number;
  hourlyRate: number;
}

export interface DailyReport {
  date: string; // YYYY-MM-DD
  checkIn: string | null; // HH:mm
  checkOut: string | null; // HH:mm
  totalHours: number;
  extraHours: number;
  lateMinutes: number;
  isMissingLogs: boolean;
  isLate: boolean;
}

export interface EmployeeMonthlyReport {
  employeeId: string;
  employeeName: string;
  department: string;
  dailyReports: DailyReport[];
  totalWorkedHours: number;
  totalLateArrivals: number;
  totalSalary: number;
  totalExtraHours: number;
}
