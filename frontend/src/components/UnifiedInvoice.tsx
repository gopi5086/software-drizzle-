import React from 'react';

export interface RoomDetail {
  type: string;
  count: number;
  rate: number;
}

export interface UnifiedInvoiceData {
  guestName: string;
  guestPhone?: string;
  guestEmail?: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  numRooms: number;
  roomType: string;
  rooms?: RoomDetail[];
  specialRequirements?: string;
  specialRequirementsAmount?: number;
  earlyCheckinAmount?: number;
  earlyCheckinTime?: string;
  lateCheckoutAmount?: number;
  lateCheckoutTime?: string;
  stayCosyAmount?: number;
  rate?: number;
  totalTariff: number;
  advance?: number;
  balanceDue?: number;
  nights?: number;
  extraBed?: boolean;
  extraBedAmount?: number;
  checkInTime?: string;
  checkOutTime?: string;
  status?: string;
  created_at?: string;
  address?: string;
  id_proof?: string;
  breakfast?: string;
  breakfastAmount?: number;
  location?: string;
}

interface UnifiedInvoiceProps {
  data: UnifiedInvoiceData;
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

const UnifiedInvoice: React.FC<UnifiedInvoiceProps> = ({ data }) => {
  const isChennai = (data.location || '').trim().toLowerCase() === 'chennai';
  const totalTariffVal = Number(data.totalTariff || 0);
  const advanceVal = Number(data.advance || 0);
  const balanceDueVal = data.balanceDue !== undefined ? Number(data.balanceDue) : (totalTariffVal - advanceVal);

  const upiUrl = `upi://pay?pa=9962822355@okbizaxis&pn=DrizzleDrop%20Inn${balanceDueVal > 0 ? `&am=${balanceDueVal}` : ''}`;
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(upiUrl)}`;

  // Derive nights
  let nights = data.nights || 0;
  if (!nights && data.checkIn && data.checkOut) {
    const inDate = parseLocalDate(data.checkIn);
    const outDate = parseLocalDate(data.checkOut);
    if (inDate && outDate) {
      const diff = outDate.getTime() - inDate.getTime();
      nights = Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)));
    }
  }
  if (!nights) nights = 1;

  // Determine standard check-in time vs early check-in time
  const hasEarlyCheckin = Number(data.earlyCheckinAmount || 0) > 0 || Boolean(data.earlyCheckinTime?.trim());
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
  const standardCheckOutTime = (data.checkOutTime || '').trim() || '11:00 A.M';

  // Build Table Rows
  const tableRows: { label: React.ReactNode; value: number | string; shade: boolean }[] = [
    { label: <><strong>Location:</strong></>, value: data.location || 'Ooty', shade: true },
    { label: <><strong>Check-In Date:</strong></>, value: formatDate(data.checkIn), shade: false },
    { label: <><strong>Check-Out Date:</strong></>, value: formatDate(data.checkOut), shade: true },
    { label: <strong>Total Number of Guests (Adults)</strong>, value: data.adults, shade: false },
    { label: <><strong>Total Number of Guests</strong> <span style={{ fontWeight: 'normal', fontSize: '10px' }}>(Kids - Below 10 years)</span></>, value: data.children, shade: true },
    { label: <strong>No. of Rooms</strong>, value: data.numRooms, shade: false },
    { label: <strong>No. of Nights</strong>, value: nights, shade: true },
  ];

  let shadeCount = false;

  // Room Rent (Segregated)
  let roomSubtotal = 0;
  if (data.rooms && data.rooms.length > 0) {
    data.rooms.forEach((room) => {
      const count = Number(room.count) || 1;
      const rate = Number(room.rate) || 0;
      const lineTotal = count * rate * nights;
      roomSubtotal += lineTotal;
      tableRows.push({
        label: (
          <>
            {room.type}{' '}
            <span style={{ fontWeight: 'normal', fontSize: '10px', color: '#475569' }}>
              (₹{rate.toLocaleString()}/night × {count} {count === 1 ? 'Room' : 'Rooms'} × {nights} {nights === 1 ? 'Night' : 'Nights'})
            </span>
          </>
        ),
        value: `₹ ${lineTotal.toLocaleString()}`,
        shade: shadeCount,
      });
      shadeCount = !shadeCount;
    });
  } else {
    const count = Number(data.numRooms) || 1;
    const rate = Number(data.rate) || 0;
    const lineTotal = count * rate * nights;
    roomSubtotal += lineTotal;
    tableRows.push({
      label: (
        <>
          {data.roomType}{' '}
          <span style={{ fontWeight: 'normal', fontSize: '10px', color: '#475569' }}>
            (₹{rate.toLocaleString()}/night × {count} {count === 1 ? 'Room' : 'Rooms'} × {nights} {nights === 1 ? 'Night' : 'Nights'})
          </span>
        </>
      ),
      value: `₹ ${lineTotal.toLocaleString()}`,
      shade: shadeCount,
    });
    shadeCount = !shadeCount;
  }

  // Early Check-in (Segregated)
  if (data.earlyCheckinAmount && Number(data.earlyCheckinAmount) > 0) {
    tableRows.push({
      label: (
        <>
          <strong>Early Check-in Charges</strong>
          {effectiveEarlyCheckinTime && (
            <span style={{ fontWeight: 'normal', fontSize: '10px', color: '#475569' }}> ({effectiveEarlyCheckinTime})</span>
          )}
        </>
      ),
      value: `₹ ${Number(data.earlyCheckinAmount).toLocaleString()}`,
      shade: shadeCount,
    });
    shadeCount = !shadeCount;
  }

  // Late Check-out (Segregated)
  if (data.lateCheckoutAmount && Number(data.lateCheckoutAmount) > 0) {
    tableRows.push({
      label: (
        <>
          <strong>Late Check-out Charges</strong>
          {data.lateCheckoutTime && (
            <span style={{ fontWeight: 'normal', fontSize: '10px', color: '#475569' }}> ({data.lateCheckoutTime})</span>
          )}
        </>
      ),
      value: `₹ ${Number(data.lateCheckoutAmount).toLocaleString()}`,
      shade: shadeCount,
    });
    shadeCount = !shadeCount;
  }

  // Extra Bed (Segregated)
  const extraBedAmt = Number(data.extraBedAmount || 0);
  if (data.extraBed || extraBedAmt > 0) {
    const val = extraBedAmt > 0 ? extraBedAmt : 500;
    tableRows.push({
      label: <strong>Extra Bed Charges</strong>,
      value: `₹ ${val.toLocaleString()}`,
      shade: shadeCount,
    });
    shadeCount = !shadeCount;
  }

  // Stay Cosy / Extra Charges (only if not duplicating roomSubtotal)
  const stayCosyVal = Number(data.stayCosyAmount || 0);
  if (stayCosyVal > 0 && !(roomSubtotal > 0 && Math.abs(stayCosyVal - roomSubtotal) < 1)) {
    tableRows.push({
      label: <strong>Extra Charges</strong>,
      value: `₹ ${stayCosyVal.toLocaleString()}`,
      shade: shadeCount,
    });
    shadeCount = !shadeCount;
  }

  // Special Requirements (Segregated)
  if (data.specialRequirementsAmount && Number(data.specialRequirementsAmount) > 0) {
    tableRows.push({
      label: (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <strong>Special Requirements</strong>
          {data.specialRequirements && (
            <span style={{ fontWeight: 'normal', fontSize: '9px', fontStyle: 'italic', color: '#475569' }}>
              ({data.specialRequirements})
            </span>
          )}
        </div>
      ),
      value: `₹ ${Number(data.specialRequirementsAmount).toLocaleString()}`,
      shade: shadeCount,
    });
    shadeCount = !shadeCount;
  }

  // Breakfast Charges (Segregated)
  if (data.breakfastAmount && Number(data.breakfastAmount) > 0) {
    tableRows.push({
      label: <strong>Breakfast Charges</strong>,
      value: `₹ ${Number(data.breakfastAmount).toLocaleString()}`,
      shade: shadeCount,
    });
    shadeCount = !shadeCount;
  }

  const documentTitle =
    data.status === 'Completed'
      ? 'RECEIPT'
      : data.status === 'Confirmed'
        ? 'INVOICE'
        : 'QUOTATION FOR ENQUIRY';

  const isLongTitle = documentTitle === 'QUOTATION FOR ENQUIRY';

  return (
    <div
      id="unified-invoice"
      style={{
        background: '#fff',
        maxWidth: '780px',
        margin: '0 auto',
        fontFamily: 'Arial, Helvetica, sans-serif',
        fontSize: '11px',
        color: '#000',
        paddingBottom: '12px',
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    >
      {/* ── TOP HEADER ── */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '18px 32px 10px',
          gap: '12px',
        }}
      >
        {/* Dear guest */}
        <div style={{ flex: '1 1 0', minWidth: 0 }}>
          <p style={{ fontSize: '13px', margin: 0, lineHeight: '1.35' }}>
            Dear <strong>{data.guestName || 'Guest'}</strong>,
          </p>
          {data.address && <p style={{ fontSize: '10px', color: '#555', margin: '3px 0 0', lineHeight: '1.3' }}>Address: {data.address}</p>}
          {data.id_proof && <p style={{ fontSize: '10px', color: '#555', margin: '2px 0 0', lineHeight: '1.3' }}>ID: {data.id_proof}</p>}
        </div>

        {/* Logo */}
        <div style={{ flex: '0 0 auto', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <img src="/logo.png" alt="DrizzleDrop Inn" style={{ height: '66px', width: 'auto', objectFit: 'contain', display: 'block' }} />
        </div>

        {/* INVOICE / QUOTATION label */}
        <div style={{ flex: '1 1 0', textAlign: 'right', minWidth: 0 }}>
          <h1
            style={{
              fontSize: isLongTitle ? '17px' : '24px',
              fontWeight: 900,
              margin: 0,
              lineHeight: '1.2',
              letterSpacing: '0.6px',
              color: '#1e3a5f',
            }}
          >
            {documentTitle}
          </h1>
          {data.created_at && (
            <p style={{ margin: '4px 0 0', fontSize: '9px', fontWeight: 'bold', color: '#475569' }}>
              Generated: {new Date(data.created_at).toLocaleString('en-IN')}
            </p>
          )}
        </div>
      </div>

      {/* Greetings */}
      <div style={{ padding: '4px 32px 10px' }}>
        <p style={{ margin: 0, color: '#4a854a', fontStyle: 'italic', fontWeight: 'bold', fontSize: '11.5px', lineHeight: '1.35' }}>
          Greetings from DrizzleDrop Inn ({data.location || 'Ooty'})!!
        </p>
      </div>

      {/* ── MAIN TABLE ── */}
      <div style={{ margin: '0 32px', border: '1px solid #b8c8d8' }}>
        {tableRows.map((row, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              padding: '5px 10px',
              background: row.shade ? '#e8eff7' : '#fff',
              borderBottom: '1px solid #d1dce6',
              lineHeight: '1.35',
            }}
          >
            <span style={{ fontWeight: 'bold' }}>{row.label}</span>
            <span style={{ fontWeight: 'bold', whiteSpace: 'nowrap', textAlign: 'right' }}>{row.value}</span>
          </div>
        ))}

        {/* Total row */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '8px 10px',
            background: '#1e3a5f',
            color: '#fff',
            fontWeight: 900,
            fontSize: '12.5px',
            lineHeight: '1.3',
          }}
        >
          <span>Net Pay / Total Tariff for {nights} {nights === 1 ? 'Night' : 'Nights'} (in Rs)</span>
          <span style={{ whiteSpace: 'nowrap' }}>₹ {totalTariffVal.toLocaleString()}</span>
        </div>

        {/* Advance & Balance Due rows */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '4px 10px',
            background: '#f8fafc',
            borderBottom: '1px solid #d1dce6',
            fontSize: '10.5px',
          }}
        >
          <span style={{ fontWeight: 'bold', color: '#334155' }}>Advance Paid</span>
          <span style={{ fontWeight: 'bold', color: '#15803d', whiteSpace: 'nowrap' }}>₹ {advanceVal.toLocaleString()}</span>
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '5px 10px',
            background: '#eef4fb',
            fontSize: '11.5px',
          }}
        >
          <span style={{ fontWeight: 900, color: '#1e3a5f' }}>Balance Due at Hotel</span>
          <span style={{ fontWeight: 900, color: '#1e3a5f', whiteSpace: 'nowrap' }}>₹ {balanceDueVal.toLocaleString()}</span>
        </div>
      </div>

      {/* ── INCLUSIONS + QR SIDE BY SIDE ── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '20px', padding: '12px 32px 0' }}>
        {/* Left column */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* Rate includes */}
          <div style={{ marginBottom: '8px' }}>
            <p style={{ margin: '0 0 2px', color: '#d97706', fontWeight: 'bold', fontSize: '11px' }}>The above rate includes:</p>
            {data.breakfast && <p style={{ margin: '0', fontWeight: 'bold', lineHeight: '1.35' }}>{data.breakfast}</p>}
            <p style={{ margin: '0', fontWeight: 'bold', lineHeight: '1.35' }}>Tax</p>
          </div>

          {/* Booking policy */}
          <div style={{ background: '#94a3b8', color: '#fff', padding: '7px 10px', fontSize: '10px', fontWeight: 'bold', lineHeight: '1.4', marginBottom: '10px', borderRadius: '3px' }}>
            As per the booking policy, First Night Rent OR 30% of the total rent should be paid as prepayment (Advance Amount).
          </div>

          {/* Payment Methods */}
          <div>
            <h3 style={{ margin: '0 0 3px', color: '#4a7fb5', fontWeight: 900, fontSize: '13px' }}>PAYMENT METHODS:</h3>
            <p style={{ margin: '0 0 5px', color: '#d32f2f', fontWeight: 'bold', fontSize: '11px' }}>Bank Account details for Payment.</p>

            <table style={{ fontSize: '10px', width: '100%', borderCollapse: 'collapse', marginBottom: '8px' }}>
              <tbody>
                <tr>
                  <td style={{ color: '#444', padding: '2px 0', width: '40%' }}>Beneficiary Name</td>
                  <td style={{ padding: '2px 0', fontWeight: 'bold' }}>DrizzleDrop Inn</td>
                </tr>
                <tr>
                  <td style={{ color: '#444', padding: '2px 0' }}>Account number</td>
                  <td style={{ padding: '2px 0', fontWeight: 'bold' }}>50200013228242</td>
                </tr>
                <tr>
                  <td style={{ color: '#444', padding: '2px 0' }}>Account Type</td>
                  <td style={{ padding: '2px 0' }}>Current</td>
                </tr>
                <tr>
                  <td style={{ color: '#444', padding: '2px 0', verticalAlign: 'top' }}>Address</td>
                  <td style={{ padding: '2px 0', lineHeight: '1.35' }}>
                    &quot;HDFC BANK LTD.<br />421/C1 ETTINES ROAD,<br />OOTY -643001&quot;
                  </td>
                </tr>
                <tr>
                  <td style={{ color: '#444', padding: '2px 0' }}>RTGS / NEFT / IFSC</td>
                  <td style={{ fontWeight: 'bold', padding: '2px 0' }}>HDFC0001270</td>
                </tr>
              </tbody>
            </table>

            <div style={{ background: '#fde8cc', padding: '5px 10px', marginBottom: '4px', borderRadius: '3px', fontSize: '12px', fontWeight: 'bold', lineHeight: '1.3' }}>
              <span style={{ display: 'inline-block', width: '96px' }}>GOOGLE PAY</span>
              <span>: 9962822355</span>
            </div>
            <div style={{ padding: '3px 10px', fontSize: '11px', fontWeight: 'bold', lineHeight: '1.3' }}>
              <span style={{ display: 'inline-block', width: '96px' }}>PAYTM</span>
              <span>: 9962822355</span>
            </div>
          </div>
        </div>

        {/* QR Card (GPay style) */}
        <div style={{ width: '195px', flexShrink: 0 }}>
          <div style={{
            background: '#1973e8',
            borderRadius: '10px',
            padding: '10px',
            boxSizing: 'border-box',
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          }}>
            <div style={{
              background: '#fff',
              borderRadius: '6px',
              padding: '10px 6px 8px',
              color: '#000',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '2px', marginBottom: '2px' }}>
                <span style={{ fontSize: '18px', fontWeight: 'bold', color: '#1973e8' }}>G</span>
                <span style={{ fontSize: '18px', fontWeight: 'bold', color: '#ea4335' }}> P</span>
                <span style={{ fontSize: '18px', fontWeight: 'bold', color: '#fbbc05' }}>a</span>
                <span style={{ fontSize: '18px', fontWeight: 'bold', color: '#34a853' }}>y</span>
              </div>
              <div style={{ fontSize: '7px', color: '#5f6368', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '-2px', marginBottom: '6px' }}>
                accepted here
              </div>

              <div style={{ fontSize: '10px', fontWeight: 'bold', color: '#202124', margin: '0' }}>DrizzleDrop Inn</div>
              <div style={{ fontSize: '7.5px', color: '#5f6368', margin: '2px 0 4px' }}>+91 99628 22355</div>

              <div style={{ margin: '4px 0', background: '#fff', padding: '3px', border: '1px solid #dadce0', borderRadius: '4px' }}>
                <img
                  src={qrCodeUrl}
                  alt="Payment QR Code"
                  style={{ width: '100px', height: '100px', display: 'block' }}
                />
              </div>

              <div style={{ fontSize: '7px', color: '#5f6368', wordBreak: 'break-all' }}>9962822355@okbizaxis</div>

              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', marginTop: '6px', borderTop: '1px solid #f1f3f4', paddingTop: '6px', width: '100%' }}>
                <span style={{ fontSize: '7px', fontWeight: 'bold', color: '#1973e8' }}>BHIM</span>
                <span style={{ fontSize: '7px', fontWeight: 'bold', color: '#2e7d32', fontStyle: 'italic' }}>UPI</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── BLUE NOTE ── */}
      <div
        style={{
          margin: '12px 32px 0',
          background: '#1e3a5f',
          color: '#fff',
          textAlign: 'center',
          padding: '8px 14px',
          fontSize: '10px',
          lineHeight: '1.45',
          borderRadius: '4px',
        }}
      >
        <span style={{ textDecoration: 'underline', fontWeight: 'bold' }}>Note:</span>{' '}
        Once the payment is done, please send the transaction details via WhatsApp or SMS to +91 9962822355. Get the confirmation receipt.
      </div>

      {/* ── CANCELLATION POLICY ── */}
      <div style={{ padding: '12px 32px 0', textAlign: 'center' }}>
        <p style={{ margin: '0 0 4px', color: '#d32f2f', textDecoration: 'underline', fontWeight: 'bold', fontSize: '12px' }}>
          Cancellation Policy:
        </p>
        <p style={{ margin: '0', color: '#d32f2f', fontWeight: 'bold', fontSize: '10px', lineHeight: '1.45' }}>
          The guest can cancel free of charge until 3 days before arrival.
        </p>
        <p style={{ margin: '2px 0', color: '#d32f2f', fontWeight: 'bold', fontSize: '10px', lineHeight: '1.45' }}>
          The guest will be charged the first night if they cancel within 3 days before arrival.
        </p>
        <p style={{ margin: '3px 0 0', fontSize: '10px', color: '#334155' }}>Refund will be processed within 3 - 6 days.</p>
      </div>

      {/* ── CHECK-IN / CHECK-OUT TIMES ── */}
      <div
        style={{
          margin: '10px 32px 0',
          padding: '8px 16px',
          background: '#f8fafc',
          border: '1px solid #d1dce6',
          borderRadius: '6px',
          fontSize: '10.5px',
          fontWeight: 'bold',
          textAlign: 'center',
          lineHeight: '1.5',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: '28px' }}>
          <span>Check-in Time: {standardCheckInTime}</span>
          <span>Check-out Time: {standardCheckOutTime}</span>
        </div>
        {(effectiveEarlyCheckinTime || Number(data.earlyCheckinAmount || 0) > 0) && (
          <div style={{ marginTop: '4px', color: '#1e3a5f', fontSize: '10.5px' }}>
            Early Check-in Time: {effectiveEarlyCheckinTime || 'Applicable (Early Check-in Included)'}
          </div>
        )}
        {data.lateCheckoutTime && (
          <div style={{ marginTop: '3px', color: '#1e3a5f', fontSize: '10.5px' }}>
            Late Check-out Time: {data.lateCheckoutTime}
          </div>
        )}
      </div>

      {/* ── FOOTER ── */}
      <div style={{ textAlign: 'center', padding: '12px 32px 6px' }}>
        <p style={{ margin: '0 0 4px', color: '#4a9a4a', fontWeight: 'bold', fontSize: '19px', fontStyle: 'italic' }}>
          Thank you for your business
        </p>
        <p style={{ margin: '0 0 6px', color: '#e67e00', fontWeight: 900, fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          PLEASE REACH OUT TO MANAGERS FOR ANY FURTHER ASSISTANCE AFTER BOOKING
        </p>

        {isChennai ? (
          <div style={{ margin: '0 0 8px', color: '#1e3a5f', fontWeight: 900, fontSize: '14px', lineHeight: '1.45' }}>
            <div>Manager: +91 84388 61737 &nbsp;|&nbsp; +91 97911 78349</div>
          </div>
        ) : (
          <p style={{ margin: '0 0 8px', color: '#1e3a5f', fontWeight: 900, fontSize: '16px' }}>
            Manager: &nbsp; 9150486153
          </p>
        )}

        <div style={{ fontSize: '10px', fontWeight: 'bold', lineHeight: '1.55', color: '#1e293b' }}>
          {isChennai ? (
            <>
              <p style={{ margin: 0 }}>DrizzleDrop Inn, Chennai, Tamil Nadu</p>
              <p style={{ margin: 0 }}>Ph: +91 84388 61737, +91 97911 78349</p>
            </>
          ) : (
            <>
              <p style={{ margin: 0 }}>215 H, Dispensary Road, Fern Hill, Ooty, Tamil Nadu 643004</p>
              <p style={{ margin: 0 }}>Ph: 0423 - 2440551, 0423 - 2440552</p>
            </>
          )}
        </div>
        <div style={{ fontSize: '11px', lineHeight: '1.5', marginTop: '2px', color: '#334155' }}>
          <p style={{ margin: 0 }}>Email: stay@drizzledropinn.com &nbsp;|&nbsp; Website: www.drizzledropinn.com</p>
        </div>
      </div>
    </div>
  );
};

export default UnifiedInvoice;
