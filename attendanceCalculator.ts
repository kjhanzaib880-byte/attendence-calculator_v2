
import { addDays, differenceInMinutes, format, isAfter, isBefore, parse, setHours, setMinutes, startOfDay } from 'date-fns';
import { AttendanceLog, DailyReport, EmployeeMonthlyReport, ShiftConfig } from '../types';

export const calculateMonthlyReport = (
  employeeId: string,
  logs: AttendanceLog[],
  config: ShiftConfig,
  year: number,
  month: number // 0-indexed
): EmployeeMonthlyReport => {
  const employeeLogs = logs.filter(l => l.employeeId === employeeId);
  const employeeName = employeeLogs.length > 0 ? employeeLogs[0].employeeName : 'Unknown';
  const department = employeeLogs.length > 0 ? employeeLogs[0].department : 'N/A';

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const dailyReports: DailyReport[] = [];

  const [startH, startM] = config.startTime.split(':').map(Number);
  const [endH, endM] = config.endTime.split(':').map(Number);

  for (let day = 1; day <= daysInMonth; day++) {
    const currentDate = new Date(year, month, day);
    const dateStr = format(currentDate, 'yyyy-MM-dd');

    // Define the shift window. 
    // If shift starts at 5 PM (17:00) and ends at 2 AM (02:00)
    // We look for logs between Today 12:00 PM and Tomorrow 11:59 AM
    const windowStart = setMinutes(setHours(startOfDay(currentDate), 12), 0);
    const windowEnd = addDays(windowStart, 1);

    const logsInWindow = employeeLogs
      .filter(l => isAfter(l.dateTime, windowStart) && isBefore(l.dateTime, windowEnd))
      .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime());

    let checkIn: Date | null = logsInWindow.length > 0 ? logsInWindow[0].dateTime : null;
    let checkOut: Date | null = logsInWindow.length > 1 ? logsInWindow[logsInWindow.length - 1].dateTime : null;

    // Shift boundaries for calculation
    const shiftStartTime = setMinutes(setHours(startOfDay(currentDate), startH), startM);
    // If end time is less than start time, it's next day
    const shiftEndTimeBase = setMinutes(setHours(startOfDay(currentDate), endH), endM);
    const shiftEndTime = endH < startH ? addDays(shiftEndTimeBase, 1) : shiftEndTimeBase;

    let totalHours = 0;
    let lateMinutes = 0;
    let extraHours = 0;
    let isLate = false;

    if (checkIn && checkOut) {
      totalHours = Math.max(0, differenceInMinutes(checkOut, checkIn) / 60);
      
      // Late calculation
      const lateDiff = differenceInMinutes(checkIn, shiftStartTime);
      if (lateDiff > config.gracePeriodMinutes) {
        lateMinutes = lateDiff;
        isLate = true;
      }

      // Extra hours
      const standardDuration = differenceInMinutes(shiftEndTime, shiftStartTime) / 60;
      extraHours = Math.max(0, totalHours - standardDuration);
    }

    dailyReports.push({
      date: dateStr,
      checkIn: checkIn ? format(checkIn, 'HH:mm') : null,
      checkOut: checkOut ? format(checkOut, 'HH:mm') : null,
      totalHours: Number(totalHours.toFixed(2)),
      extraHours: Number(extraHours.toFixed(2)),
      lateMinutes,
      isLate,
      isMissingLogs: !checkIn || !checkOut
    });
  }

  const totalWorkedHours = dailyReports.reduce((sum, r) => sum + r.totalHours, 0);
  const totalLateArrivals = dailyReports.filter(r => r.isLate).length;
  const totalExtraHours = dailyReports.reduce((sum, r) => sum + r.extraHours, 0);

  return {
    employeeId,
    employeeName,
    department,
    dailyReports,
    totalWorkedHours: Number(totalWorkedHours.toFixed(2)),
    totalLateArrivals,
    totalSalary: Number((totalWorkedHours * config.hourlyRate).toFixed(2)),
    totalExtraHours: Number(totalExtraHours.toFixed(2))
  };
};
