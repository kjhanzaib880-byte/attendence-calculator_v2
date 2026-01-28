
import { AttendanceLog } from '../types';

export const parseRawAttendanceData = (rawText: string): AttendanceLog[] => {
  const lines = rawText.trim().split('\n');
  const logs: AttendanceLog[] = [];

  // Skip header if present (Name Name No. Date Time)
  const startIndex = lines[0].toLowerCase().includes('name') ? 1 : 0;

  for (let i = startIndex; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Use a regex to capture groups from the tab/space separated data
    // Format: Dept | Name | ID | Date Time
    // Pattern: [DEPT] [NAME] [ID] [DATE TIME]
    // The provided data seems tab or multiple space separated.
    const parts = line.split(/\t+/);
    
    if (parts.length < 4) {
      // Fallback for space separation if tabs fail
      const spaceParts = line.split(/\s{2,}/);
      if (spaceParts.length >= 4) {
        processParts(spaceParts, logs);
      } else {
        // Very loose fallback for messy strings
        const match = line.match(/(.*?)\s+(.*?)\s+(\d+)\s+(.*)/);
        if (match) {
          processParts([match[1], match[2], match[3], match[4]], logs);
        }
      }
    } else {
      processParts(parts, logs);
    }
  }

  return logs;
};

const processParts = (parts: string[], logs: AttendanceLog[]) => {
  const [dept, name, id, dtStr] = parts;
  const date = new Date(dtStr);
  
  if (!isNaN(date.getTime())) {
    logs.push({
      id: Math.random().toString(36).substr(2, 9),
      department: dept.trim(),
      employeeName: name.trim(),
      employeeId: id.trim(),
      dateTime: date
    });
  }
};
