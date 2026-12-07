// Mock data and mock API for browser testing with NEXT_PUBLIC_HOTEL_MODERATOR_MOCKS=true.
// Mirrors backend response shapes so the real API client can be swapped in later.

import type {
  Room,
  CreateRoomInput,
  UpdateRoomInput,
  AvailabilityRange,
  CreateAvailabilityInput,
  UpdateAvailabilityInput,
  HotelPolicy,
  UpsertHotelPolicyInput,
  Reservation,
  RoomStatusView,
  RoomStatusSegmentStatus,
} from "./types"
import { addDays, toDateKey } from "./utils"

const DEMO_HOTEL_ID = "6afce923b5911939b2c0094d"

const now = new Date()
const today = toDateKey(now)
const tomorrow = toDateKey(addDays(now, 1))
const nextWeek = toDateKey(addDays(now, 7))
const nextMonth = toDateKey(addDays(now, 30))

const baseRooms: Room[] = [
  {
    _id: "room_101",
    hotelId: DEMO_HOTEL_ID,
    roomNumber: "101",
    name: "Deluxe Sea View 101",
    type: "DOUBLE",
    beds: 2,
    maxOccupancy: 3,
    pricePerNight: "120.50",
    isActive: true,
    createdAt: "2026-10-01T10:00:00Z",
    updatedAt: "2026-10-01T10:00:00Z",
  },
  {
    _id: "room_102",
    hotelId: DEMO_HOTEL_ID,
    roomNumber: "102",
    name: "Executive King 102",
    type: "KING",
    beds: 1,
    maxOccupancy: 2,
    pricePerNight: "150.00",
    isActive: true,
    createdAt: "2026-10-01T10:00:00Z",
    updatedAt: "2026-10-01T10:00:00Z",
  },
  {
    _id: "room_103",
    hotelId: DEMO_HOTEL_ID,
    roomNumber: "103",
    name: "Twin Garden 103",
    type: "TWIN",
    beds: 2,
    maxOccupancy: 2,
    pricePerNight: "110.00",
    isActive: false,
    createdAt: "2026-10-01T10:00:00Z",
    updatedAt: "2026-11-15T09:00:00Z",
  },
  {
    _id: "room_201",
    hotelId: DEMO_HOTEL_ID,
    roomNumber: "201",
    name: "Suite Ocean 201",
    type: "SUITE",
    beds: 1,
    maxOccupancy: 4,
    pricePerNight: "250.00",
    isActive: true,
    createdAt: "2026-10-01T10:00:00Z",
    updatedAt: "2026-10-01T10:00:00Z",
  },
]

const baseAvailability: AvailabilityRange[] = [
  {
    _id: "avail_1",
    hotelId: DEMO_HOTEL_ID,
    roomId: "room_101",
    startDate: today,
    endDate: nextMonth,
    status: "AVAILABLE",
  },
  {
    _id: "avail_2",
    hotelId: DEMO_HOTEL_ID,
    roomId: "room_102",
    startDate: today,
    endDate: nextMonth,
    status: "AVAILABLE",
  },
  {
    _id: "avail_3",
    hotelId: DEMO_HOTEL_ID,
    roomId: "room_103",
    startDate: today,
    endDate: nextMonth,
    status: "BLOCKED",
  },
  {
    _id: "avail_4",
    hotelId: DEMO_HOTEL_ID,
    roomId: "room_201",
    startDate: today,
    endDate: nextWeek,
    status: "AVAILABLE",
  },
  {
    _id: "avail_5",
    hotelId: DEMO_HOTEL_ID,
    roomId: "room_201",
    startDate: nextWeek,
    endDate: nextMonth,
    status: "BLOCKED",
  },
]

const basePolicy: HotelPolicy = {
  hotelId: DEMO_HOTEL_ID,
  checkInTime: "14:00",
  checkOutTime: "12:00",
  cancellationTiers: [
    { daysBeforeCheckIn: 7, refundPercentage: 100 },
    { daysBeforeCheckIn: 3, refundPercentage: 50 },
    { daysBeforeCheckIn: 1, refundPercentage: 0 },
  ],
  version: 1,
}

const baseReservations: Reservation[] = [
  {
    id: "res_001",
    bookingReference: "HR-1001",
    guest: { id: "guest_1", name: "Leila Mansour", email: "leila@example.com" },
    checkInDate: tomorrow,
    checkOutDate: nextWeek,
    status: "CONFIRMED",
    rooms: [{ roomId: "room_101", roomNumber: "101", name: "Deluxe Sea View 101" }],
    adultCount: 2,
    childCount: 0,
    totalPrice: "843.50",
    currency: "USD",
  },
  {
    id: "res_002",
    bookingReference: "HR-1002",
    guest: { id: "guest_2", name: "Omar Salah", email: "omar@example.com" },
    checkInDate: nextWeek,
    checkOutDate: addDays(now, 10).toISOString().split("T")[0],
    status: "PENDING_PAYMENT",
    rooms: [{ roomId: "room_102", roomNumber: "102", name: "Executive King 102" }],
    adultCount: 1,
    childCount: 0,
    totalPrice: "150.00",
    currency: "USD",
  },
  {
    id: "res_003",
    bookingReference: "HR-1003",
    guest: { id: "guest_3", name: "Fatima Zahran", email: undefined },
    checkInDate: today,
    checkOutDate: tomorrow,
    status: "COMPLETED",
    rooms: [{ roomId: "room_201", roomNumber: "201", name: "Suite Ocean 201" }],
    adultCount: 2,
    childCount: 1,
    totalPrice: "250.00",
    currency: "USD",
  },
  {
    id: "res_004",
    bookingReference: "HR-1004",
    guest: { id: "guest_4", name: "Khaled Nassif", email: "khaled@example.com" },
    checkInDate: addDays(now, -5).toISOString().split("T")[0],
    checkOutDate: addDays(now, -2).toISOString().split("T")[0],
    status: "CANCELLED",
    rooms: [{ roomId: "room_103", roomNumber: "103", name: "Twin Garden 103" }],
    adultCount: 1,
    childCount: 0,
    totalPrice: "110.00",
    currency: "USD",
  },
]

const PAGE_SIZE = 10

interface MockError extends Error {
  status?: number
  code?: string
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export const mockData = {
  rooms: [...baseRooms],
  availability: [...baseAvailability],
  policy: { ...basePolicy },
  reservations: [...baseReservations],
}

export const mockApi = {
  // -------- Rooms --------
  listRooms: async (page: number) => {
    await delay(300)
    const items = [...mockData.rooms].sort((a, b) => a.roomNumber.localeCompare(b.roomNumber))
    const total = items.length
    const totalPages = Math.ceil(total / PAGE_SIZE)
    return {
      items: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
      meta: {
        page,
        pageSize: PAGE_SIZE,
        totalItems: total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    }
  },
  getRoom: async (roomId: string) => {
    await delay(200)
    const room = mockData.rooms.find((r) => r._id === roomId)
    if (!room) throw new Error("Room not found")
    return { ...room }
  },
  createRoom: async (dto: CreateRoomInput) => {
    await delay(400)
    const exists = mockData.rooms.some(
      (r) => r.roomNumber === dto.roomNumber || r.name === dto.name,
    )
    if (exists) {
      const err: MockError = new Error("Room number and room name must be unique within the hotel")
      err.status = 409
      err.code = "BAD_REQUEST"
      throw err
    }
    const room: Room = {
      _id: `room_${Date.now()}`,
      hotelId: DEMO_HOTEL_ID,
      roomNumber: dto.roomNumber.trim(),
      name: dto.name.trim(),
      type: dto.type.trim(),
      beds: dto.beds,
      maxOccupancy: dto.maxOccupancy,
      pricePerNight: dto.pricePerNight,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    mockData.rooms.push(room)
    return { ...room }
  },
  updateRoom: async (roomId: string, dto: UpdateRoomInput) => {
    await delay(400)
    const idx = mockData.rooms.findIndex((r) => r._id === roomId)
    if (idx === -1) throw new Error("Room not found")
    mockData.rooms[idx] = {
      ...mockData.rooms[idx],
      ...dto,
      updatedAt: new Date().toISOString(),
    }
    return { ...mockData.rooms[idx] }
  },
  deactivateRoom: async (roomId: string) => {
    await delay(300)
    const idx = mockData.rooms.findIndex((r) => r._id === roomId)
    if (idx === -1) throw new Error("Room not found")
    if (roomId === "room_101") {
      const err: MockError = new Error(
        "Room cannot be deactivated while it has an upcoming CONFIRMED or PENDING_PAYMENT reservation",
      )
      err.status = 400
      err.code = "BAD_REQUEST"
      throw err
    }
    mockData.rooms[idx].isActive = false
    mockData.rooms[idx].updatedAt = new Date().toISOString()
    return { ...mockData.rooms[idx] }
  },
  activateRoom: async (roomId: string) => {
    await delay(300)
    const idx = mockData.rooms.findIndex((r) => r._id === roomId)
    if (idx === -1) throw new Error("Room not found")
    mockData.rooms[idx].isActive = true
    mockData.rooms[idx].updatedAt = new Date().toISOString()
    return { ...mockData.rooms[idx] }
  },
  deleteRoom: async (roomId: string) => {
    await delay(300)
    const idx = mockData.rooms.findIndex((r) => r._id === roomId)
    if (idx === -1) throw new Error("Room not found")
    if (roomId === "room_201") {
      const err: MockError = new Error(
        "A room that has been reserved cannot be deleted; deactivate it instead",
      )
      err.status = 400
      err.code = "BAD_REQUEST"
      throw err
    }
    mockData.rooms.splice(idx, 1)
    return { deleted: true, id: roomId }
  },

  // -------- Availability --------
  listAvailability: async (roomId: string) => {
    await delay(250)
    return mockData.availability.filter((a) => a.roomId === roomId).sort((a, b) => a.startDate.localeCompare(b.startDate))
  },
  createAvailability: async (roomId: string, dto: CreateAvailabilityInput) => {
    await delay(350)
    const overlap = mockData.availability.some(
      (a) =>
        a.roomId === roomId &&
        a.status === dto.status &&
        a.startDate < dto.endDate &&
        a.endDate > dto.startDate,
    )
    if (overlap) {
      const err: MockError = new Error(`Overlapping ${dto.status} range exists for this room`)
      err.status = 400
      err.code = "BAD_REQUEST"
      throw err
    }
    const range: AvailabilityRange = {
      _id: `avail_${Date.now()}`,
      hotelId: DEMO_HOTEL_ID,
      roomId,
      startDate: dto.startDate,
      endDate: dto.endDate,
      status: dto.status,
    }
    mockData.availability.push(range)
    return { ...range }
  },
  updateAvailability: async (roomId: string, dto: UpdateAvailabilityInput) => {
    await delay(350)
    const idx = mockData.availability.findIndex((a) => a._id === dto.availabilityId && a.roomId === roomId)
    if (idx === -1) throw new Error("Availability record not found")
    mockData.availability[idx] = {
      ...mockData.availability[idx],
      ...(dto.startDate !== undefined ? { startDate: dto.startDate } : {}),
      ...(dto.endDate !== undefined ? { endDate: dto.endDate } : {}),
      ...(dto.status !== undefined ? { status: dto.status } : {}),
    }
    return { ...mockData.availability[idx] }
  },
  deleteAvailability: async (roomId: string, availabilityId: string) => {
    await delay(300)
    const idx = mockData.availability.findIndex((a) => a._id === availabilityId && a.roomId === roomId)
    if (idx === -1) throw new Error("Availability record not found")
    mockData.availability.splice(idx, 1)
    return { deleted: true, id: availabilityId }
  },
  statusView: async (startDate: string, endDate: string) => {
    await delay(300)
    const rooms: RoomStatusView["rooms"] = []
    for (const room of mockData.rooms.sort((a, b) => a.roomNumber.localeCompare(b.roomNumber))) {
      const segments: RoomStatusView["rooms"][number]["segments"] = []
      const ranges = mockData.availability.filter((a) => a.roomId === room._id)
      const bookings = mockData.reservations.filter((b) =>
        b.rooms.some((r) => r.roomId === room._id) &&
        b.checkInDate < endDate &&
        b.checkOutDate > startDate &&
        (b.status === "CONFIRMED" || b.status === "PENDING_PAYMENT")
      )
      let d = new Date(startDate + "T00:00:00Z")
      const end = new Date(endDate + "T00:00:00Z")
      while (d < end) {
        const dayKey = toDateKey(d)
        let status: RoomStatusSegmentStatus | null = null
        let bookingRef: string | null = null
        let bookingStatus: string | undefined
        const booking = bookings.find((b) => b.checkInDate <= dayKey && b.checkOutDate > dayKey)
        if (booking) {
          status = "BOOKED"
          bookingRef = booking.bookingReference ?? null
          bookingStatus = booking.status
        } else if (ranges.some((r) => r.status === "BLOCKED" && r.startDate <= dayKey && r.endDate > dayKey)) {
          status = "BLOCKED"
        } else if (ranges.some((r) => r.status === "AVAILABLE" && r.startDate <= dayKey && r.endDate > dayKey)) {
          status = "AVAILABLE"
        }
        if (!status) {
          d = addDays(d, 1)
          continue
        }
        const last = segments[segments.length - 1]
        if (last && last.status === status && last.bookingReference === bookingRef) {
          last.endDate = toDateKey(addDays(d, 1))
        } else {
          segments.push({
            status,
            startDate: dayKey,
            endDate: toDateKey(addDays(d, 1)),
            ...(bookingRef ? { bookingReference: bookingRef, bookingStatus } : {}),
          })
        }
        d = addDays(d, 1)
      }
      rooms.push({
        roomId: room._id,
        roomNumber: room.roomNumber,
        name: room.name,
        isActive: room.isActive,
        segments,
      })
    }
    return {
      hotelId: DEMO_HOTEL_ID,
      startDate,
      endDate,
      rooms,
    }
  },

  // -------- Policies --------
  getPolicy: async () => {
    await delay(200)
    return { ...mockData.policy }
  },
  upsertPolicy: async (dto: UpsertHotelPolicyInput) => {
    await delay(400)
    const days = dto.cancellationTiers.map((t) => t.daysBeforeCheckIn)
    if (new Set(days).size !== days.length) {
      const err: MockError = new Error("Cancellation tier day thresholds must be unique")
      err.status = 400
      err.code = "BAD_REQUEST"
      throw err
    }
    mockData.policy = {
      ...mockData.policy,
      checkInTime: dto.checkInTime,
      checkOutTime: dto.checkOutTime,
      cancellationTiers: [...dto.cancellationTiers].sort((a, b) => b.daysBeforeCheckIn - a.daysBeforeCheckIn),
      version: mockData.policy.version + 1,
    }
    return { ...mockData.policy }
  },

  // -------- Reservations --------
  listReservations: async (page: number, status?: string) => {
    await delay(300)
    let items = [...mockData.reservations]
    if (status) items = items.filter((r) => r.status === status)
    items.sort((a, b) => b.checkInDate.localeCompare(a.checkInDate))
    const total = items.length
    const totalPages = Math.ceil(total / PAGE_SIZE)
    return {
      items: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
      meta: {
        page,
        pageSize: PAGE_SIZE,
        totalItems: total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    }
  },
}
