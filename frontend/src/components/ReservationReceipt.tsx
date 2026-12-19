import React from 'react';

export interface ReceiptRoom {
  type: string;
  count: number;
  rate: number;
}

interface ReceiptData {
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  roomType: string;
  numRooms: number;
  rooms?: ReceiptRoom[];
  specialRequirements?: string;
  specialRequirementsAmount?: number;
  earlyCheckinAmount?: number;
  earlyCheckinTime?: string;
  lateCheckoutAmount?: number;
  lateCheckoutTime?: string;
  extraBedAmount?: number;
  stayCosyAmount?: number;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  totalTariff: number;
  advance: number;
  balanceDue: number;
  checkInTime: string;
  checkOutTime: string;
  created_at?: string;
  breakfast?: string;
  breakfastAmount?: number;
  location?: string;
}

interface ReservationReceiptProps {
  data: ReceiptData;
}

const parseLocalDate = (dateStr?: string): Date | null => {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const d = new Date(trimmed + 'T00:00:00');
    return isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(trimmed);
  return isNaN(d.getTime()) ? null : d;
};

const formatDate = (dateStr: string) => {
  if (!dateStr) return '--';
  const d = parseLocalDate(dateStr);
  if (!d) return 'Invalid Date';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' }).replace(/ /g, '-');
};

const ReservationReceipt: React.FC<ReservationReceiptProps> = ({ data }) => {
  const isChennai = (data.location || '').trim().toLowerCase() === 'chennai';
  const branchLocation = isChennai ? 'Chennai' : (data.location || 'Ooty');
  const gmapUrl = isChennai
    ? 'https://share.google/ujA0MK4T91tc2zUn3'
    : 'https://share.google/mbWboYQfzAzZYFMxu';

  let nights = 1;
  const inDate = parseLocalDate(data.checkIn);
  const outDate = parseLocalDate(data.checkOut);
  if (inDate && outDate) {
    const diff = outDate.getTime() - inDate.getTime();
    nights = Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }

  const roomSubtotal = (data.rooms || []).reduce((sum, r) => sum + (Number(r.count || 1) * Number(r.rate || 0) * nights), 0);
  const showStayCosy = (data.stayCosyAmount || 0) > 0 && !(roomSubtotal > 0 && Math.abs((data.stayCosyAmount || 0) - roomSubtotal) < 1);

  const hasEarlyCheckin = (data.earlyCheckinAmount || 0) > 0 || Boolean(data.earlyCheckinTime?.trim());
  const rawCheckInTime = (data.checkInTime || '').trim();
  const explicitEarlyTime = (data.earlyCheckinTime || '').trim();
  const isDefaultCheckIn = rawCheckInTime === '12:00 Noon' || rawCheckInTime === '12:00';
  const standardCheckInTime =
    hasEarlyCheckin && !explicitEarlyTime && rawCheckInTime && !isDefaultCheckIn
      ? '12:00 Noon'
      : (rawCheckInTime || '12:00 Noon');
  const effectiveEarlyCheckinTime =
    explicitEarlyTime ||
    (hasEarlyCheckin && rawCheckInTime && !isDefaultCheckIn ? rawCheckInTime : '');

  return (
    <div
      id="reservation-receipt"
      style={{
        background: '#fff',
        maxWidth: '720px',
        margin: '0 auto',
        fontFamily: 'Arial, Helvetica, sans-serif',
        color: '#222',
        border: '1px solid #ccc',
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    >
      {/* ── BLUE HEADER BAR ── */}
      <div
        style={{
          background: '#3d5a80',
          color: '#fff',
          textAlign: 'center',
          padding: '22px 20px',
        }}
      >
        <h1
          style={{
            margin: 0,
            fontSize: '28px',
            fontWeight: 900,
            letterSpacing: '4px',
            textTransform: 'uppercase',
          }}
        >
          RESERVATION RECEIPT
        </h1>
        {data.created_at && (
          <p style={{ margin: '4px 0 0', fontSize: '10px', fontWeight: 'bold' }}>
            Generated: {new Date(data.created_at).toLocaleString('en-IN')}
          </p>
        )}
      </div>

      {/* ── BODY ── */}
      <div style={{ padding: '24px 36px 16px' }}>

        {/* Dear Guest + Logo */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
          <p style={{ fontSize: '14px', margin: 0, color: '#333' }}>
            Dear <strong style={{ color: '#111' }}>{data.guestName || 'Guest'}</strong>,
          </p>
          <img src="/logo.png" alt="DrizzleDrop Inn" style={{ height: '60px', width: 'auto', objectFit: 'contain' }} />
        </div>

        {/* Greetings line */}
        <p style={{ fontSize: '13px', color: '#2a7e3b', margin: '0 0 6px 20px', fontWeight: 700, fontStyle: 'italic' }}>
          Greetings from <strong>DrizzleDrop Inn ({branchLocation})!!</strong>
        </p>
        <p style={{ fontSize: '12.5px', color: '#444', margin: '0 0 14px 20px', fontWeight: 500 }}>
          Please carry the reservation confirmation receipt.
        </p>

        {/* Advance received */}
        {data.advance > 0 && (
          <p style={{ fontSize: '14px', fontWeight: 'bold', color: '#d97706', margin: '0 0 4px 20px' }}>
            Received Rs.{data.advance.toLocaleString()}/- as advance
          </p>
        )}

        {/* Booking confirmed */}
        <h2 style={{ fontSize: '26px', fontWeight: 900, color: '#2a7e3b', margin: '0 0 14px 20px' }}>
          Your booking is confirmed.
        </h2>

        {/* Hotel Location + Guest Phone + Tariff + Balance */}
        <div style={{ marginLeft: '20px', marginBottom: '14px' }}>
          <p style={{ fontSize: '13px', fontWeight: 'bold', margin: '4px 0' }}>
            Hotel Location: <span style={{ fontWeight: 'normal' }}>{branchLocation}</span>
          </p>
          <p style={{ fontSize: '13px', fontWeight: 'bold', margin: '4px 0' }}>
            Guest Phone No.: <span style={{ fontWeight: 'normal' }}>{data.guestPhone || '--'}</span>
          </p>
          <p style={{ fontSize: '13px', fontWeight: 'bold', margin: '4px 0' }}>
            Total Tariff: Rs.{data.totalTariff.toLocaleString()}/-
          </p>
          <p style={{ fontSize: '16px', fontWeight: 900, color: '#2563eb', margin: '4px 0' }}>
            Balance Amount: Rs.{data.balanceDue.toLocaleString()}/-
          </p>
        </div>

        {/* Divider */}
        <hr style={{ border: 'none', borderTop: '1px solid #ddd', margin: '14px 0' }} />

        {/* Room Type + Breakfast */}
        <div style={{ marginLeft: '20px', marginBottom: '4px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '40px', marginBottom: '8px' }}>
            <span style={{ fontSize: '13px', fontWeight: 'bold', minWidth: '120px' }}>Room Configuration:</span>
            <div style={{ flex: 1 }}>
              {data.rooms && data.rooms.length > 0 ? (
                data.rooms.map((room, idx) => (
                  <div key={idx} style={{ marginBottom: '4px', borderBottom: idx < data.rooms!.length - 1 ? '1px dotted #eee' : 'none', paddingBottom: '4px' }}>
                    <p style={{ margin: 0, fontSize: '13px', fontWeight: 'bold' }}>{room.count} x {room.type} @ ₹{room.rate}</p>
                  </div>
                ))
              ) : (
                <p style={{ margin: 0, fontSize: '13px', fontWeight: 'bold' }}>{data.numRooms} x {data.roomType}</p>
              )}
              {data.breakfast && <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#2a7e3b', fontWeight: 600 }}>{data.breakfast}</p>}
            </div>
          </div>

          {/* Extra Charges */}
          {((data.earlyCheckinAmount || 0) > 0 || (data.lateCheckoutAmount || 0) > 0 || (data.extraBedAmount || 0) > 0 || showStayCosy || (data.specialRequirementsAmount || 0) > 0 || (data.breakfastAmount || 0) > 0) && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '40px', marginTop: '10px' }}>
              <span style={{ fontSize: '13px', fontWeight: 'bold', minWidth: '120px' }}>Extra Charges:</span>
              <div style={{ flex: 1 }}>
                {(data.earlyCheckinAmount || 0) > 0 && (
                  <p style={{ margin: '0 0 2px', fontSize: '12px' }}>
                    Early Check-in: ₹{data.earlyCheckinAmount}{effectiveEarlyCheckinTime ? ` (${effectiveEarlyCheckinTime})` : ''}
                  </p>
                )}
                {(data.lateCheckoutAmount || 0) > 0 && (
                  <p style={{ margin: '0 0 2px', fontSize: '12px' }}>
                    Late Check-out: ₹{data.lateCheckoutAmount}{data.lateCheckoutTime ? ` (${data.lateCheckoutTime})` : ''}
                  </p>
                )}
                {(data.extraBedAmount || 0) > 0 && <p style={{ margin: '0 0 2px', fontSize: '12px' }}>Extra Bed: ₹{data.extraBedAmount}</p>}
                {showStayCosy && <p style={{ margin: '0 0 2px', fontSize: '12px' }}>Extra Charges: ₹{data.stayCosyAmount}</p>}
                {(data.breakfastAmount || 0) > 0 && <p style={{ margin: '0 0 2px', fontSize: '12px' }}>Breakfast: ₹{data.breakfastAmount}</p>}
                {(data.specialRequirementsAmount || 0) > 0 && (
                  <div style={{ margin: '0 0 2px' }}>
                    <p style={{ margin: 0, fontSize: '12px' }}>Special Requirements: ₹{data.specialRequirementsAmount}</p>
                    <p style={{ margin: 0, fontSize: '10px', color: '#666', fontStyle: 'italic' }}>({data.specialRequirements})</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Divider */}
        <hr style={{ border: 'none', borderTop: '1px solid #ddd', margin: '14px 0' }} />

        {/* Check-In / Check-Out Dates */}
        <div style={{ marginLeft: '20px', marginBottom: '4px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
            <span style={{ fontSize: '13px', fontWeight: 'bold' }}>Check-In Date:</span>
            <span style={{ fontSize: '13px' }}>{formatDate(data.checkIn)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '13px', fontWeight: 'bold' }}>Check-Out Date:</span>
            <span style={{ fontSize: '13px' }}>{formatDate(data.checkOut)}</span>
          </div>
        </div>

        {/* Divider */}
        <hr style={{ border: 'none', borderTop: '1px solid #ddd', margin: '14px 0' }} />

        {/* Guest Count */}
        <div style={{ marginLeft: '20px', marginBottom: '4px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
            <span style={{ fontSize: '13px' }}>Total Number of Guests (Adults)</span>
            <span style={{ fontSize: '13px', fontWeight: 'bold' }}>{data.adults}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '13px' }}>
              Total Number of Guests <span style={{ fontSize: '11px' }}>(Kids - Below 10 years)</span>
            </span>
            <span style={{ fontSize: '13px', fontWeight: 'bold' }}>{data.children}</span>
          </div>
        </div>

        {/* Divider */}
        <hr style={{ border: 'none', borderTop: '1px solid #ddd', margin: '14px 0' }} />

        {/* Check-in / Check-out Times */}
        <div style={{ marginLeft: '20px', marginBottom: '14px' }}>
          <div style={{ display: 'flex', gap: '30px', marginBottom: '4px' }}>
            <span style={{ fontSize: '13px', minWidth: '130px' }}>Check-in Time</span>
            <span style={{ fontSize: '13px', fontWeight: 600 }}>{standardCheckInTime}</span>
          </div>
          {(effectiveEarlyCheckinTime || (data.earlyCheckinAmount || 0) > 0) && (
            <div style={{ display: 'flex', gap: '30px', marginBottom: '4px' }}>
              <span style={{ fontSize: '13px', minWidth: '130px' }}>Early Check-in Time</span>
              <span style={{ fontSize: '13px', fontWeight: 600, color: '#1e3a5f' }}>
                {effectiveEarlyCheckinTime || 'Applicable'}
              </span>
            </div>
          )}
          <div style={{ display: 'flex', gap: '30px', marginBottom: data.lateCheckoutTime ? '4px' : '0' }}>
            <span style={{ fontSize: '13px', minWidth: '130px' }}>Check-Out Time</span>
            <span style={{ fontSize: '13px', fontWeight: 600 }}>{data.checkOutTime || '11:00 A.M'}</span>
          </div>
          {data.lateCheckoutTime && (
            <div style={{ display: 'flex', gap: '30px' }}>
              <span style={{ fontSize: '13px', minWidth: '130px' }}>Late Check-out Time</span>
              <span style={{ fontSize: '13px', fontWeight: 600, color: '#1e3a5f' }}>{data.lateCheckoutTime}</span>
            </div>
          )}
        </div>

        {/* ── CANCELLATION POLICY ── */}
        <div style={{ textAlign: 'center', marginBottom: '16px' }}>
          <h4 style={{ margin: '0 0 8px', fontSize: '14px', fontWeight: 900, color: '#d32f2f', textDecoration: 'underline', textTransform: 'uppercase', letterSpacing: '1px' }}>
            Cancellation Policy
          </h4>
          <p style={{ margin: 0, fontSize: '12px', color: '#555', lineHeight: '1.7' }}>
            The guest can cancel free of charge until 3 days before arrival.<br />
            Cancellations made within 3 days of arrival will be charged for the first night.<br />
            Refunds, if applicable, will be processed within 3 to 6 days
          </p>
        </div>

        {/* ── HOTEL CONTACT DETAILS ── */}
        <div style={{ textAlign: 'center', marginBottom: '8px' }}>
          <p style={{ margin: '0 0 4px', fontSize: '13px', fontWeight: 900, color: '#222' }}>Hotel Contact Details</p>
          {isChennai ? (
            <p style={{ margin: '0 0 6px', fontSize: '12px', fontWeight: 'bold', color: '#333' }}>
              DrizzleDrop Inn, Chennai, Tamil Nadu &nbsp;|&nbsp; Ph: +91 84388 61737, +91 97911 78349
            </p>
          ) : (
            <p style={{ margin: '0 0 6px', fontSize: '12px', fontWeight: 'bold', color: '#333' }}>
              Landline: 0423 - 2440551, 0423 - 2440552
            </p>
          )}
        </div>

        {/* ── GREEN MANAGER BAR ── */}
        <div
          style={{
            background: '#4caf50',
            color: '#fff',
            textAlign: 'center',
            padding: '8px 10px',
            fontWeight: 900,
            fontSize: '14px',
            marginBottom: '8px',
          }}
        >
          {isChennai ? 'Manager: +91 84388 61737, +91 97911 78349' : 'Manager : 9150486153'}
        </div>

        {/* Email & Website */}
        <div style={{ textAlign: 'center', marginBottom: '6px' }}>
          <p style={{ margin: '0 0 2px', fontSize: '12px', color: '#444' }}>E-Mail: stay@drizzledropinn.com</p>
          <p style={{ margin: 0, fontSize: '12px', color: '#444' }}>website: www.drizzledropinn.com</p>
        </div>
      </div>

      {/* ── FOOTER ── */}
      <div style={{ textAlign: 'center', padding: '12px 20px 16px', borderTop: '1px solid #eee' }}>
        <p style={{ margin: '0 0 4px', fontSize: '14px', fontWeight: 'bold', color: '#2a7e3b' }}>
          Thank You for Choosing <span style={{ fontStyle: 'italic' }}>DrizzleDrop Inn ({branchLocation})</span>
        </p>
        <p style={{ margin: '0 0 8px', fontSize: '12px', color: '#2a7e3b', fontWeight: 600 }}>
          We look forward to welcoming you and hope you have a wonderful stay.
        </p>
        <p style={{ margin: 0, fontSize: '11px', color: '#334155', fontWeight: 'bold' }}>
          Google Map Location ({branchLocation}):{' '}
          <a
            href={gmapUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: '#1973e8', textDecoration: 'underline', wordBreak: 'break-all' }}
          >
            {gmapUrl}
          </a>
        </p>
      </div>
    </div>
  );
};

export default ReservationReceipt;
export type { ReceiptData };
