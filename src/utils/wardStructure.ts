import { BedRecord, PatientData, RoomType, ShiftSession, ShiftType, TeamZone } from '../types/handover';

/**
 * Pemetaan tepat Ruangan Sakura:
 * - 10 Ruangan (Sakura 1 - Sakura 10) x 3 Bed (Bed 1, Bed 2, Bed 3) = 30 Bed
 * - 3 Ruangan (Sakura 11 - Sakura 13) x 1 Bed (Bed 1) = 3 Bed
 * Total = 33 Tempat Tidur
 */
export function getRoomAndTeamForBed(bedNumber: number): {
  bedCode: string;
  roomLabel: string;
  roomType: RoomType;
  roomBedSlot: string;
  team: TeamZone;
} {
  if (bedNumber >= 31 && bedNumber <= 33) {
    const roomNum = bedNumber - 20; // 11, 12, 13
    return {
      bedCode: 'Bed 1',
      roomLabel: `Sakura ${roomNum}`,
      roomType: 'VIP',
      roomBedSlot: 'VIP',
      team: 'Tim C',
    };
  }

  const roomNum = Math.ceil(bedNumber / 3); // 1 .. 10
  const slotNum = ((bedNumber - 1) % 3) + 1; // 1, 2, 3
  const bedCode = `Bed ${slotNum}`;
  const roomLabel = `Sakura ${roomNum}`;

  const team: TeamZone =
    roomNum <= 4 ? 'Tim A' : roomNum <= 7 ? 'Tim B' : 'Tim C';

  return {
    bedCode,
    roomLabel,
    roomType: 'Reguler',
    roomBedSlot: 'Reguler',
    team,
  };
}

export function createEmptyBed(bedNumber: number): BedRecord {
  const { bedCode, roomLabel, roomType, roomBedSlot, team } = getRoomAndTeamForBed(bedNumber);
  return {
    bedNumber,
    bedCode,
    roomLabel,
    roomType,
    roomBedSlot,
    team,
    occupied: false,
    patient: null,
    handover: {
      verified: false,
      verifiedBy: '',
      verifiedAt: '',
      shiftVerified: 'Pagi',
      receiverNote: '',
    },
    lastModifiedAt: new Date().toISOString(),
    lastModifiedBy: '',
  };
}

export function createBlankWard33(): BedRecord[] {
  return Array.from({ length: 33 }, (_, i) => createEmptyBed(i + 1));
}

export function createDefaultPatientData(admittedDate: string): PatientData {
  const nowDate = new Date();
  const now = nowDate.toISOString();
  const localToday = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`;
  return {
    name: '',
    mrn: '',
    age: 0,
    gender: 'L',
    diagnosis: '',
    dpjp: '',
    dpjpVisited: false,
    consultants: [],
    admittedDate: admittedDate || localToday,
    admittedAt: now,
    consciousness: 'Compos Mentis',
    acuity: 'Stabil',
    vitals: {
      systolic: 120,
      diastolic: 80,
      heartRate: 80,
      respRate: 20,
      temperature: 36.6,
      spo2: 98,
      painScore: 0,
      oxygenSupport: false,
      oxygenDetail: 'Udara Ruangan',
      updatedAt: now,
    },
    safety: {
      hasAllergy: false,
      allergyNote: '',
      fallRisk: 'Rendah',
      npoStatus: false,
      isolation: false,
      isolationNote: '',
      highAlertMeds: false,
      highAlertNote: '',
    },
    sbar: {
      situation: '',
      background: '',
      assessment: '',
      recommendation: '',
      ivAccess: '',
      therapy: '',
      pendingTasks: [],
      completedTasks: [],
    },
  };
}

function detectCurrentShift(): ShiftType {
  const hour = new Date().getHours();
  if (hour >= 7 && hour < 14) return 'Pagi';
  if (hour >= 14 && hour < 21) return 'Sore';
  return 'Malam';
}

export function createInitialShiftSession(): ShiftSession {
  return {
    date: new Date().toLocaleDateString('en-CA'),
    shift: detectCurrentShift(),
    kashift: '',
    perawatPelaksana1: '',
    perawatPelaksana2: '',
    nextKashift: '',
    nextPerawatPelaksana1: '',
    nextPerawatPelaksana2: '',
    startedAt: new Date().toISOString(),
    generalWardNote: '',
  };
}
