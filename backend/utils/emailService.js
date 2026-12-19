const nodemailer = require('nodemailer');
const path = require('path');

// Ensure .env is loaded regardless of process cwd
require('dotenv').config({ path: path.join(__dirname, '../.env') });
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
require('dotenv').config();

const getEmailCredentials = () => {
  require('dotenv').config({ path: path.join(__dirname, '../.env') });
  require('dotenv').config({ path: path.join(__dirname, '../../.env') });
  require('dotenv').config();

  const rawUser = (process.env.EMAIL_USER || '').trim();
  const emailUser = (rawUser.includes('@') ? rawUser : process.env.EMAIL_FROM) || 'drizzledropinnhotel@gmail.com';
  const emailPass = (process.env.EMAIL_PASS ? process.env.EMAIL_PASS.replace(/\s+/g, '') : '') || 'agcunbuibedbcvuz';
  const emailHost = (process.env.EMAIL_HOST || 'smtp.gmail.com').trim();
  const emailPort = parseInt(process.env.EMAIL_PORT, 10) || 465;

  return { emailUser, emailPass, emailHost, emailPort };
};

// Primary: Port 465 (SSL) with forced IPv4 (CRITICAL for Hostinger/cloud hosts)
const getPrimaryTransporter = () => {
  const { emailUser, emailPass, emailHost, emailPort } = getEmailCredentials();
  const port = emailPort || 465;
  const isSecure = port === 465;

  return nodemailer.createTransport({
    host: emailHost,
    port: port,
    secure: isSecure,
    auth: {
      user: emailUser,
      pass: emailPass,
    },
    family: 4, // CRITICAL FOR HOSTINGER: force IPv4 (avoids hanging on dead IPv6 routes)
    tls: {
      rejectUnauthorized: false,
      minVersion: 'TLSv1.2',
    },
    connectionTimeout: 12000,
    greetingTimeout: 8000,
    socketTimeout: 15000,
  });
};

// Fallback: Port 587 (STARTTLS) with forced IPv4 if 465 is blocked by Hostinger firewall
const getFallbackTransporter = () => {
  const { emailUser, emailPass, emailHost } = getEmailCredentials();

  return nodemailer.createTransport({
    host: emailHost,
    port: 587,
    secure: false, // STARTTLS
    requireTLS: true,
    auth: {
      user: emailUser,
      pass: emailPass,
    },
    family: 4, // CRITICAL FOR HOSTINGER: force IPv4
    tls: {
      rejectUnauthorized: false,
      minVersion: 'TLSv1.2',
    },
    connectionTimeout: 12000,
    greetingTimeout: 8000,
    socketTimeout: 15000,
  });
};

// Smart sender that tries Primary (port 465), and if blocked/failed, tries Fallback (port 587)
const sendMailWithFallback = async (mailOptions) => {
  let primaryError = null;
  try {
    const primary = getPrimaryTransporter();
    const info = await primary.sendMail(mailOptions);
    console.log(`✅ Email sent via primary SMTP (${info.messageId})`);
    return { success: true, messageId: info.messageId };
  } catch (err) {
    primaryError = err;
    console.warn(`⚠️ Primary SMTP send failed: ${err.message} (${err.code}). Trying fallback on port 587...`);
  }

  try {
    const fallback = getFallbackTransporter();
    const info = await fallback.sendMail(mailOptions);
    console.log(`✅ Email sent via fallback port 587 (${info.messageId})`);
    return { success: true, messageId: info.messageId };
  } catch (fallbackErr) {
    console.error(`❌ Fallback SMTP send also failed: ${fallbackErr.message} (${fallbackErr.code})`);
    return {
      success: false,
      error: `Primary (465): ${primaryError?.message || 'failed'} | Fallback (587): ${fallbackErr.message}`,
    };
  }
};

// Initial verification
const initialPrimary = getPrimaryTransporter();
initialPrimary.verify((error) => {
  if (error) {
    console.warn('⚠️ Primary SMTP verify warning:', error.message, '- will use fallback on port 587 if needed');
    const fallback = getFallbackTransporter();
    fallback.verify((fErr) => {
      if (fErr) {
        console.error('⚠️ Fallback SMTP verify warning:', fErr.message);
      } else {
        console.log('✅ Fallback SMTP (port 587) is ready');
      }
    });
  } else {
    console.log('✅ Email service is ready to send messages via', getEmailCredentials().emailUser);
  }
});

const parseDate = (val) => {
  if (!val) return null;
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? null : val;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      const year = parseInt(match[1], 10);
      const month = parseInt(match[2], 10) - 1;
      const day = parseInt(match[3], 10);
      return new Date(year, month, day);
    }
  }
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
};

const formatDate = (date) => {
  const d = parseDate(date);
  if (!d) return '--';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' }).replace(/ /g, '-');
};

const safeParseRoomDetails = (val) => {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === 'object') return [val];
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return parsed;
        if (parsed && typeof parsed === 'object') return [parsed];
      } catch (e) {
        // Fall back below
      }
    }
    return [{ type: trimmed, count: 1, rate: 0 }];
  }
  return [];
};

const getBranchContact = (location) => {
  const isChennai = (location || '').trim().toLowerCase() === 'chennai';
  if (isChennai) {
    return {
      isChennai: true,
      branchName: 'Chennai',
      gmapUrl: 'https://share.google/ujA0MK4T91tc2zUn3',
      managerNumbers: '+91 84388 61737, +91 97911 78349',
      addressHtml: 'DrizzleDrop Inn, Chennai, Tamil Nadu<br>Ph: +91 84388 61737, +91 97911 78349',
    };
  }
  return {
    isChennai: false,
    branchName: (location || '').trim() || 'Ooty',
    gmapUrl: 'https://share.google/mbWboYQfzAzZYFMxu',
    managerNumbers: '+91 91504 86153',
    addressHtml: '215 H, Dispensary Road, Fern Hill, Ooty, Tamil Nadu 643004<br>Ph: 0423 - 2440551, 0423 - 2440552',
  };
};

const shouldShowStayCosy = (record, details, nights) => {
  const stayCosy = Number(record.stay_cosy_amount || 0);
  if (stayCosy <= 0) return false;
  const roomSubtotal = details.reduce((sum, r) => sum + (Number(r.count || 1) * Number(r.rate || 0) * nights), 0);
  if (roomSubtotal > 0 && Math.abs(stayCosy - roomSubtotal) < 1) {
    return false;
  }
  return true;
};

const isDefaultCheckInTime = (val) => val === '12:00 Noon' || val === '12:00';

const buildTimesHtml = (record) => {
  const rawCheckIn = (record.check_in_time || '').trim();
  const standardCheckIn = (record.early_checkin_amount > 0 && !record.early_checkin_time && rawCheckIn && !isDefaultCheckInTime(rawCheckIn))
    ? '12:00 Noon'
    : (rawCheckIn || '12:00 Noon');
  const earlyTime = record.early_checkin_time || (record.early_checkin_amount > 0 && rawCheckIn && !isDefaultCheckInTime(rawCheckIn) ? rawCheckIn : '');
  const standardCheckOut = record.check_out_time || '11:00 A.M';

  return `
    <div style="padding: 10px 30px 18px; font-size: 11px; font-weight: bold; text-align: center;">
      <div>
        <span>Check-in Time: ${standardCheckIn}</span>
        <span style="margin-left: 24px;">Check-out Time: ${standardCheckOut}</span>
      </div>
      ${earlyTime ? `<div style="margin-top: 4px; color: #1e3a5f;">Early Check-in Time: ${earlyTime}</div>` : ''}
      ${record.late_checkout_time ? `<div style="margin-top: 4px; color: #1e3a5f;">Late Check-out Time: ${record.late_checkout_time}</div>` : ''}
    </div>
  `;
};

exports.sendInvoiceEmail = async (res) => {
  if (!res || !res.guest_email) return { success: false, error: 'Guest email address is missing' };

  try {
    const invoiceNo = `DDI-${String(res.id).padStart(4, '0')}`;
    const checkInDate = parseDate(res.check_in);
    const checkOutDate = parseDate(res.check_out);
    const nights = (checkInDate && checkOutDate)
      ? Math.max(1, Math.ceil((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24)))
      : 1;

    const balanceDue = (res.total_tariff || 0) - (res.advance || 0);
    
    // UPI QR Code
    const upiUrl = `upi://pay?pa=9962822355@okbizaxis&pn=DrizzleDrop%20Inn${balanceDue > 0 ? `&am=${balanceDue}` : ''}`;
    const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(upiUrl)}`;

    // Table rows for dynamic content
    let roomsHtml = '';
    const details = safeParseRoomDetails(res.room_details);
    
    const addRow = (label, value, shade) => `
      <div style="display: flex; justify-content: space-between; padding: 6px 10px; background: ${shade ? '#e8eff7' : '#ffffff'}; border-bottom: 1px solid #d1dce6;">
        <span style="font-weight: bold; color: #1e3a5f;">${label}</span>
        <span style="font-weight: bold; color: #000;">${value}</span>
      </div>
    `;

    let rows = '';
    rows += addRow('Location:', res.location || 'Ooty', true);
    rows += addRow('Check-In Date:', formatDate(checkInDate), false);
    rows += addRow('Check-Out Date:', formatDate(checkOutDate), true);
    rows += addRow('Total Number of Guests (Adults)', res.adults || 1, false);
    rows += addRow('Total Number of Guests (Kids < 10y)', res.children || 0, true);
    rows += addRow('No. of Rooms', res.num_rooms || 1, false);

    let currentShade = true;
    if (details.length > 0) {
      details.forEach(room => {
        const roomType = room.type || res.room_type || 'Room';
        const roomCount = Number(room.count || 1);
        const roomRate = Number(room.rate) || (nights && res.num_rooms ? Math.round(res.total_tariff / nights / res.num_rooms) : (res.total_tariff || 0));
        const roomSubtotal = roomCount * roomRate * nights;
        rows += addRow(`${roomType} (₹${roomRate.toLocaleString()} × ${roomCount} Room × ${nights} Night${nights > 1 ? 's' : ''})`, `₹${roomSubtotal.toLocaleString()}`, currentShade);
        currentShade = !currentShade;
      });
    } else {
      const perRoomPerNight = nights > 0 && (res.num_rooms || 1) > 0 ? Math.round((res.total_tariff || 0) / nights / (res.num_rooms || 1)) : (res.total_tariff || 0);
      rows += addRow(`${res.room_type || 'Room'} (Per Room/Night)`, `${res.num_rooms || 1} x ₹${perRoomPerNight}`, currentShade);
      currentShade = !currentShade;
    }

  if (Number(res.early_checkin_amount) > 0) {
    rows += addRow(`Early Check-in Charges${res.early_checkin_time ? ` (${res.early_checkin_time})` : ''}`, `₹${Number(res.early_checkin_amount).toLocaleString()}`, currentShade);
    currentShade = !currentShade;
  }
  if (Number(res.late_checkout_amount) > 0) {
    rows += addRow(`Late Check-out Charges${res.late_checkout_time ? ` (${res.late_checkout_time})` : ''}`, `₹${Number(res.late_checkout_amount).toLocaleString()}`, currentShade);
    currentShade = !currentShade;
  }
  if (Number(res.extra_bed_amount) > 0) {
    rows += addRow('Extra Bed Charges', `₹${Number(res.extra_bed_amount).toLocaleString()}`, currentShade);
    currentShade = !currentShade;
  }
  if (shouldShowStayCosy(res, details, nights)) {
    rows += addRow('Extra Charges', `₹${Number(res.stay_cosy_amount).toLocaleString()}`, currentShade);
    currentShade = !currentShade;
  }
  if (Number(res.special_requirements_amount) > 0) {
    rows += addRow(`Special Requirements${res.special_requirements ? ` (${res.special_requirements})` : ''}`, `₹${Number(res.special_requirements_amount).toLocaleString()}`, currentShade);
    currentShade = !currentShade;
  }
  if (Number(res.breakfast_amount) > 0) {
    rows += addRow('Breakfast Charges', `₹${Number(res.breakfast_amount).toLocaleString()}`, currentShade);
    currentShade = !currentShade;
  }

  const branchContact = getBranchContact(res.location);

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: Arial, Helvetica, sans-serif; margin: 0; padding: 0; background: #f4f7f9; }
    .container { max-width: 650px; margin: 20px auto; background: #ffffff; border: 1px solid #e1e8ef; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; padding: 20px 30px; }
    .footer { text-align: center; padding: 20px 30px; background: #f9fafb; }
    .blue-bar { background: #1e3a5f; color: #ffffff; padding: 10px; text-align: center; font-weight: bold; font-size: 14px; }
    .red-policy { color: #d32f2f; font-weight: bold; font-size: 11px; text-align: center; }
  </style>
</head>
<body>
  <div class="container">
    <div style="padding: 20px 30px 10px;">
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td style="font-size: 14px; color: #333;">Dear <strong>${res.guest_name}</strong>,</td>
          <td align="right" style="font-size: 32px; font-weight: 900; color: #1e3a5f; letter-spacing: 2px;">INVOICE</td>
        </tr>
      </table>
      <p style="margin: 10px 0 0; color: #2a7e3b; font-style: italic; font-weight: bold; font-size: 13px;">Greetings from DrizzleDrop Inn (${branchContact.branchName})!!</p>
    </div>

    <div style="margin: 0 30px; border: 1px solid #b8c8d8;">
      ${rows}
      <div style="background: #1e3a5f; color: #ffffff; display: flex; justify-content: space-between; padding: 10px; font-weight: 900; font-size: 14px;">
        <span style="flex: 1;">Total Tariff for ${nights} Nights (in Rs)</span>
        <span style="flex: 0;">₹${Number(res.total_tariff).toLocaleString()}</span>
      </div>
    </div>

    <div style="padding: 20px 30px;">
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td width="60%" valign="top">
            <p style="margin: 0 0 5px; color: #d97706; font-weight: bold; font-size: 12px;">The above rate includes:</p>
            ${res.breakfast ? `<p style="margin: 0; font-weight: bold; font-size: 12px;">• ${res.breakfast}</p>` : ''}
            <p style="margin: 0; font-weight: bold; font-size: 12px;">• Tax</p>
            
            <div style="background: #a8b5c4; color: #ffffff; padding: 8px; font-size: 10px; font-weight: bold; margin-top: 15px; border-radius: 4px;">
              As per the booking policy, First Night Rent OR 30% of the total rent should be paid as prepayment (Advance Amount).
            </div>

            <h3 style="margin: 15px 0 5px; color: #1e3a5f; font-weight: 900; font-size: 14px;">PAYMENT METHODS:</h3>
            <p style="margin: 0 0 5px; color: #d32f2f; font-weight: bold; font-size: 11px;">Bank Account details for Payment.</p>
            <table width="100%" style="font-size: 11px; color: #444;">
              <tr><td width="40%">Beneficiary Name</td><td><strong>DrizzleDrop Inn</strong></td></tr>
              <tr><td>Account number</td><td><strong>50200013228242</strong></td></tr>
              <tr><td>Account Type</td><td><strong>Current</strong></td></tr>
              <tr><td valign="top">Bank / IFSC</td><td><strong>HDFC BANK / HDFC0001270</strong></td></tr>
            </table>

            <div style="background: #fde8cc; padding: 6px; margin: 10px 0; font-size: 12px; font-weight: bold;">
              GOOGLE PAY / PAYTM : 9962822355
            </div>
          </td>
          <td width="40%" align="center" valign="top">
            <div style="border: 4px solid #1973e8; border-radius: 8px; padding: 10px; width: 160px; background: white;">
               <div style="font-size: 16px; font-weight: bold; color: #1973e8; margin-bottom: 5px;">G Pay</div>
               <div style="font-size: 10px; color: #5f6368; margin-bottom: 8px;">DrizzleDrop Inn</div>
               <img src="${qrCodeUrl}" width="140" height="140" style="display: block; margin: 0 auto;">
               <div style="font-size: 8px; color: #5f6368; margin-top: 5px; word-break: break-all;">9962822355@okbizaxis</div>
            </div>
          </td>
        </tr>
      </table>
    </div>

    <div class="blue-bar" style="margin: 0 30px;">
      NOTE: Once the Payment is done, please message details to +91 9962822355. Get the confirmation receipt.
    </div>

    <div style="padding: 20px 30px; text-align: center;">
      <p style="text-decoration: underline; color: #d32f2f; font-weight: bold; font-size: 12px; margin-bottom: 5px;">Cancellation Policy:</p>
      <p style="color: #d32f2f; font-weight: bold; font-size: 10px; margin: 0;">• Free cancellation until 3 days before arrival.</p>
      <p style="color: #d32f2f; font-weight: bold; font-size: 10px; margin: 2px 0;">• One night charge if cancelled within 3 days.</p>
      <p style="font-size: 10px; margin-top: 5px;">Refund processed within 3-6 business days.</p>
    </div>

    ${buildTimesHtml(res)}

    <div class="footer">
      <p style="margin: 0; color: #2a7e3b; font-weight: bold; font-size: 18px; font-style: italic;">Thank you for your business</p>
      <p style="margin: 10px 0; color: #1e3a5f; font-weight: 900; font-size: 16px;">Manager: ${branchContact.managerNumbers}</p>
      <div style="font-size: 10px; color: #666; line-height: 1.5;">
        ${branchContact.addressHtml}<br>
        stay@drizzledropinn.com | www.drizzledropinn.com
      </div>
    </div>
  </div>
</body>
</html>
  `;

    const { emailUser } = getEmailCredentials();
    const result = await sendMailWithFallback({
      from: `"Drizzle Drop Inn" <${emailUser}>`,
      to: res.guest_email,
      subject: `Booking Confirmation & Invoice - ${invoiceNo}`,
      html: html,
    });
    return result;
  } catch (error) {
    console.error('Error sending invoice email:', error);
    return { success: false, error: error.message };
  }
};

exports.sendReceiptEmail = async (res) => {
  if (!res || !res.guest_email) return { success: false, error: 'Guest email address is missing' };

  try {
    const receiptNo = `REC-${String(res.id).padStart(4, '0')}`;
    const checkInDate = parseDate(res.check_in);
    const checkOutDate = parseDate(res.check_out);

    const balanceDue = (res.total_tariff || 0) - (res.advance || 0);
    const details = safeParseRoomDetails(res.room_details);

  let roomsHtml = '';
  if (details.length > 0) {
    details.forEach((room, idx) => {
      roomsHtml += `
        <div style="margin-bottom: 4px; border-bottom: ${idx < details.length - 1 ? '1px dotted #eee' : 'none'}; padding-bottom: 4px;">
          <p style="margin: 0; font-size: 13px; font-weight: bold;">${room.count} x ${room.type} @ ₹${room.rate}</p>
        </div>
      `;
    });
  } else {
    roomsHtml = `<p style="margin: 0; font-size: 13px; font-weight: bold;">${res.num_rooms} x ${res.room_type}</p>`;
  }

  const checkInDateObj = parseDate(res.check_in);
  const checkOutDateObj = parseDate(res.check_out);
  const receiptNights = (checkInDateObj && checkOutDateObj)
    ? Math.max(1, Math.ceil((checkOutDateObj.getTime() - checkInDateObj.getTime()) / (1000 * 60 * 60 * 24)))
    : 1;
  const showStayCosy = shouldShowStayCosy(res, details, receiptNights);
  const receiptBranch = getBranchContact(res.location);

  let extraChargesHtml = '';
  if (res.early_checkin_amount > 0 || res.late_checkout_amount > 0 || res.extra_bed_amount > 0 || showStayCosy || res.special_requirements_amount > 0 || res.breakfast_amount > 0) {
    extraChargesHtml += `
      <div style="display: flex; align-items: flex-start; gap: 40px; margin-top: 10px;">
        <span style="font-size: 13px; font-weight: bold; min-width: 120px;">Extra Charges:</span>
        <div style="flex: 1;">
          ${res.early_checkin_amount > 0 ? `<p style="margin: 0 0 2px; font-size: 12px;">Early Check-in: ₹${res.early_checkin_amount}${res.early_checkin_time ? ` (${res.early_checkin_time})` : ''}</p>` : ''}
          ${res.late_checkout_amount > 0 ? `<p style="margin: 0 0 2px; font-size: 12px;">Late Check-out: ₹${res.late_checkout_amount}${res.late_checkout_time ? ` (${res.late_checkout_time})` : ''}</p>` : ''}
          ${res.extra_bed_amount > 0 ? `<p style="margin: 0 0 2px; font-size: 12px;">Extra Bed: ₹${res.extra_bed_amount}</p>` : ''}
          ${showStayCosy ? `<p style="margin: 0 0 2px; font-size: 12px;">Extra Charges: ₹${res.stay_cosy_amount}</p>` : ''}
          ${res.breakfast_amount > 0 ? `<p style="margin: 0 0 2px; font-size: 12px;">Breakfast: ₹${res.breakfast_amount}</p>` : ''}
          ${res.special_requirements_amount > 0 ? `
            <div style="margin: 0 0 2px;">
              <p style="margin: 0; font-size: 12px;">Special Requirements: ₹${res.special_requirements_amount}</p>
              <p style="margin: 0; font-size: 10px; color: #666; font-style: italic;">(${res.special_requirements || ''})</p>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: Arial, Helvetica, sans-serif; margin: 0; padding: 0; background: #f4f7f9; }
    .container { max-width: 720px; margin: 20px auto; background: #ffffff; border: 1px solid #ccc; }
  </style>
</head>
<body>
  <div class="container">
    <div style="background: #3d5a80; color: #fff; text-align: center; padding: 22px 20px;">
      <h1 style="margin: 0; font-size: 28px; font-weight: 900; letter-spacing: 4px; text-transform: uppercase;">RESERVATION RECEIPT</h1>
    </div>

    <div style="padding: 24px 36px 16px;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 16px;">
        <p style="font-size: 14px; margin: 0; color: #333;">
          Dear <strong style="color: #111;">${res.guest_name || 'Guest'}</strong>,
        </p>
      </div>

      <p style="font-size: 13px; color: #2a7e3b; margin: 0 0 6px 20px; font-weight: 700; font-style: italic;">
        Greetings from <strong>DrizzleDrop Inn (${receiptBranch.branchName})!!</strong>
      </p>
      <p style="font-size: 12.5px; color: #444; margin: 0 0 14px 20px; font-weight: 500;">
        Please carry the reservation confirmation receipt.
      </p>

      ${res.advance > 0 ? `
      <p style="font-size: 14px; font-weight: bold; color: #d97706; margin: 0 0 4px 20px;">
        Received Rs.${res.advance.toLocaleString()}/- as advance
      </p>` : ''}

      <h2 style="font-size: 26px; font-weight: 900; color: #2a7e3b; margin: 0 0 14px 20px;">
        Your booking is confirmed.
      </h2>

      <div style="margin-left: 20px; margin-bottom: 14px;">
        <p style="font-size: 13px; font-weight: bold; margin: 4px 0;">
          Hotel Location: <span style="font-weight: normal;">${receiptBranch.branchName}</span>
        </p>
        <p style="font-size: 13px; font-weight: bold; margin: 4px 0;">
          Guest Phone No.: <span style="font-weight: normal;">${res.guest_phone || '--'}</span>
        </p>
        <p style="font-size: 13px; font-weight: bold; margin: 4px 0;">
          Total Tariff: Rs.${Number(res.total_tariff || 0).toLocaleString()}/-
        </p>
        <p style="font-size: 16px; font-weight: 900; color: #2563eb; margin: 4px 0;">
          Balance Amount: Rs.${balanceDue.toLocaleString()}/-
        </p>
      </div>

      <hr style="border: none; border-top: 1px solid #ddd; margin: 14px 0;" />

      <div style="margin-left: 20px; margin-bottom: 4px;">
        <div style="display: flex; align-items: flex-start; gap: 40px; margin-bottom: 8px;">
          <span style="font-size: 13px; font-weight: bold; min-width: 120px;">Room Configuration:</span>
          <div style="flex: 1;">
            ${roomsHtml}
            ${res.breakfast ? `<p style="margin: 4px 0 0; font-size: 13px; color: #2a7e3b; font-weight: 600;">${res.breakfast}</p>` : ''}
          </div>
        </div>
        ${extraChargesHtml}
      </div>

      <hr style="border: none; border-top: 1px solid #ddd; margin: 14px 0;" />

      <div style="margin-left: 20px; margin-bottom: 4px;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
          <span style="font-size: 13px; font-weight: bold;">Check-In Date:</span>
          <span style="font-size: 13px;">${formatDate(checkInDate)}</span>
        </div>
        <div style="display: flex; justify-content: space-between;">
          <span style="font-size: 13px; font-weight: bold;">Check-Out Date:</span>
          <span style="font-size: 13px;">${formatDate(checkOutDate)}</span>
        </div>
      </div>

      <hr style="border: none; border-top: 1px solid #ddd; margin: 14px 0;" />

      <div style="margin-left: 20px; margin-bottom: 4px;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
          <span style="font-size: 13px;">Total Number of Guests (Adults)</span>
          <span style="font-size: 13px; font-weight: bold;">${res.adults}</span>
        </div>
        <div style="display: flex; justify-content: space-between;">
          <span style="font-size: 13px;">
            Total Number of Guests <span style="font-size: 11px;">(Kids - Below 10 years)</span>
          </span>
          <span style="font-size: 13px; font-weight: bold;">${res.children}</span>
        </div>
      </div>

      <hr style="border: none; border-top: 1px solid #ddd; margin: 14px 0;" />

      <div style="margin-left: 20px; margin-bottom: 14px;">
        <div style="display: flex; gap: 30px; margin-bottom: 4px;">
          <span style="font-size: 13px; min-width: 130px;">Check-in Time</span>
          <span style="font-size: 13px; font-weight: 600;">${(res.early_checkin_amount > 0 && !res.early_checkin_time && res.check_in_time && !isDefaultCheckInTime(res.check_in_time)) ? '12:00 Noon' : (res.check_in_time || '12:00 Noon')}</span>
        </div>
        ${(res.early_checkin_time || (res.early_checkin_amount > 0 && res.check_in_time && !isDefaultCheckInTime(res.check_in_time))) ? `
        <div style="display: flex; gap: 30px; margin-bottom: 4px;">
          <span style="font-size: 13px; min-width: 130px;">Early Check-in Time</span>
          <span style="font-size: 13px; font-weight: 600; color: #1e3a5f;">${res.early_checkin_time || res.check_in_time}</span>
        </div>` : ''}
        <div style="display: flex; gap: 30px;">
          <span style="font-size: 13px; min-width: 130px;">Check-Out Time</span>
          <span style="font-size: 13px; font-weight: 600;">${res.check_out_time || '11:00 A.M'}</span>
        </div>
      </div>

      <div style="text-align: center; margin-bottom: 16px;">
        <h4 style="margin: 0 0 8px; font-size: 14px; font-weight: 900; color: #d32f2f; text-decoration: underline; text-transform: uppercase;">
          Cancellation Policy
        </h4>
        <p style="margin: 0; font-size: 12px; color: #555; line-height: 1.7;">
          The guest can cancel free of charge until 3 days before arrival.<br />
          Cancellations made within 3 days of arrival will be charged for the first night.<br />
          Refunds, if applicable, will be processed within 3 to 6 days
        </p>
      </div>

      <div style="text-align: center; margin-bottom: 8px;">
        <p style="margin: 0 0 4px; font-size: 13px; font-weight: 900; color: #222;">Hotel Contact Details</p>
        <p style="margin: 0 0 6px; font-size: 12px; font-weight: bold; color: #333;">
          ${receiptBranch.isChennai ? 'DrizzleDrop Inn, Chennai, Tamil Nadu | Ph: +91 84388 61737, +91 97911 78349' : 'Landline: 0423 - 2440551, 0423 - 2440552'}
        </p>
      </div>

      <div style="background: #4caf50; color: #fff; text-align: center; padding: 8px 10px; font-weight: 900; font-size: 14px; margin-bottom: 8px;">
        Manager : ${receiptBranch.managerNumbers}
      </div>

      <div style="text-align: center; margin-bottom: 10px;">
        <p style="margin: 0 0 2px; font-size: 12px; color: #444;">E-Mail: stay@drizzledropinn.com | website: www.drizzledropinn.com</p>
      </div>

      <div style="text-align: center; padding-top: 10px; border-top: 1px solid #eee;">
        <p style="margin: 0 0 4px; font-size: 14px; font-weight: bold; color: #2a7e3b;">
          Thank You for Choosing <em>DrizzleDrop Inn (${receiptBranch.branchName})</em>
        </p>
        <p style="margin: 0 0 8px; font-size: 12px; color: #2a7e3b; font-weight: 600;">
          We look forward to welcoming you and hope you have a wonderful stay.
        </p>
        <p style="margin: 0; font-size: 11px; color: #334155; font-weight: bold;">
          Google Map Location (${receiptBranch.branchName}): <a href="${receiptBranch.gmapUrl}" target="_blank" rel="noopener noreferrer" style="color: #1973e8; text-decoration: underline;">${receiptBranch.gmapUrl}</a>
        </p>
      </div>
    </div>
  </div>
</body>
</html>
  `;

    const { emailUser } = getEmailCredentials();
    const result = await sendMailWithFallback({
      from: `"Drizzle Drop Inn" <${emailUser}>`,
      to: res.guest_email,
      subject: `Reservation Receipt - ${receiptNo}`,
      html: html,
    });
    return result;
  } catch (error) {
    console.error('Error sending receipt email:', error);
    return { success: false, error: error.message };
  }
};

// ---- Enquiry Quotation Email ----
exports.sendEnquiryEmail = async (enq) => {
  if (!enq || !enq.guest_email) return { success: false, error: 'Guest email address is missing' };

  try {
    const quoteNo = `QTE-${String(enq.id).padStart(4, '0')}`;
    const checkInDate = parseDate(enq.check_in);
    const checkOutDate = parseDate(enq.check_out);
    const nights = (checkInDate && checkOutDate)
      ? Math.max(1, Math.ceil((checkOutDate - checkInDate) / (1000 * 60 * 60 * 24)))
      : 1;

    const balanceDue = (enq.total_tariff || 0) - (enq.advance || 0);
    const upiUrl = `upi://pay?pa=9962822355@okbizaxis&pn=DrizzleDrop%20Inn${balanceDue > 0 ? `&am=${balanceDue}` : ''}`;
    const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(upiUrl)}`;

    const addRow = (label, value, shade) => `
      <div style="display: flex; justify-content: space-between; padding: 6px 10px; background: ${shade ? '#e8eff7' : '#ffffff'}; border-bottom: 1px solid #d1dce6;">
        <span style="font-weight: bold; color: #1e3a5f;">${label}</span>
        <span style="font-weight: bold; color: #000;">${value}</span>
      </div>
    `;

    let rows = '';
    rows += addRow('Location:', enq.location || 'Chennai', true);
    rows += addRow('Check-In Date:', formatDate(checkInDate), false);
    rows += addRow('Check-Out Date:', formatDate(checkOutDate), true);
    rows += addRow('Total Number of Guests (Adults)', enq.adults || 1, false);
    rows += addRow('Total Number of Guests (Kids < 10y)', enq.children || 0, true);
    rows += addRow('No. of Rooms', enq.num_rooms || 1, false);

    let shade = true;
    const details = safeParseRoomDetails(enq.room_details);
  if (details.length > 0) {
    details.forEach(room => {
      const roomCount = Number(room.count || 1);
      const roomRate = Number(room.rate || 0);
      const roomSubtotal = roomCount * roomRate * nights;
      rows += addRow(`${room.type} (₹${roomRate.toLocaleString()} × ${roomCount} Room × ${nights} Night${nights > 1 ? 's' : ''})`, `₹${roomSubtotal.toLocaleString()}`, shade);
      shade = !shade;
    });
  } else {
    const perRoomPerNight = nights > 0 && (enq.num_rooms || 1) > 0 ? Math.round(enq.total_tariff / nights / (enq.num_rooms || 1)) : enq.total_tariff;
    rows += addRow(`${enq.room_type || 'Room'} (Per Room/Night)`, `${enq.num_rooms || 1} x ₹${perRoomPerNight}`, shade);
    shade = !shade;
  }

  if (Number(enq.early_checkin_amount) > 0) { rows += addRow(`Early Check-in Charges${enq.early_checkin_time ? ` (${enq.early_checkin_time})` : ''}`, `₹${Number(enq.early_checkin_amount).toLocaleString()}`, shade); shade = !shade; }
  if (Number(enq.late_checkout_amount) > 0) { rows += addRow(`Late Check-out Charges${enq.late_checkout_time ? ` (${enq.late_checkout_time})` : ''}`, `₹${Number(enq.late_checkout_amount).toLocaleString()}`, shade); shade = !shade; }
  if (Number(enq.extra_bed_amount) > 0) { rows += addRow('Extra Bed Charges', `₹${Number(enq.extra_bed_amount).toLocaleString()}`, shade); shade = !shade; }
  if (shouldShowStayCosy(enq, details, nights)) { rows += addRow('Extra Charges', `₹${Number(enq.stay_cosy_amount).toLocaleString()}`, shade); shade = !shade; }
  if (Number(enq.special_requirements_amount) > 0) { rows += addRow(`Special Requirements${enq.special_requirements ? ` (${enq.special_requirements})` : ''}`, `₹${Number(enq.special_requirements_amount).toLocaleString()}`, shade); shade = !shade; }
  if (Number(enq.breakfast_amount) > 0) { rows += addRow('Breakfast Charges', `₹${Number(enq.breakfast_amount).toLocaleString()}`, shade); shade = !shade; }

  const enqBranchContact = getBranchContact(enq.location);

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: Arial, Helvetica, sans-serif; margin: 0; padding: 0; background: #f4f7f9; }
    .container { max-width: 650px; margin: 20px auto; background: #ffffff; border: 1px solid #e1e8ef; }
    .footer { text-align: center; padding: 20px 30px; background: #f9fafb; }
    .blue-bar { background: #1e3a5f; color: #ffffff; padding: 10px; text-align: center; font-weight: bold; font-size: 14px; }
  </style>
</head>
<body>
  <div class="container">
    <div style="background: #d97706; color: #fff; padding: 12px 30px; display: flex; justify-content: space-between; align-items: center;">
      <span style="font-size: 18px; font-weight: 900; letter-spacing: 2px;">QUOTATION / ENQUIRY</span>
      <span style="font-size: 12px; font-weight: bold;">${quoteNo} | ${enq.location || 'Chennai'} Branch</span>
    </div>

    <div style="padding: 20px 30px 10px;">
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td style="font-size: 14px; color: #333;">Dear <strong>${enq.guest_name}</strong>,</td>
          <td align="right" style="font-size: 28px; font-weight: 900; color: #1e3a5f; letter-spacing: 2px;">INVOICE</td>
        </tr>
      </table>
      <p style="margin: 10px 0 0; color: #2a7e3b; font-style: italic; font-weight: bold; font-size: 13px;">Greetings from DrizzleDrop Inn (${enqBranchContact.branchName})!!</p>
      <p style="margin: 6px 0 0; color: #555; font-size: 12px;">Thank you for your enquiry. Please find your quotation details below.</p>
    </div>

    <div style="margin: 0 30px; border: 1px solid #b8c8d8;">
      ${rows}
      <div style="background: #1e3a5f; color: #ffffff; display: flex; justify-content: space-between; padding: 10px; font-weight: 900; font-size: 14px;">
        <span style="flex: 1;">Total Tariff for ${nights} Night${nights !== 1 ? 's' : ''} (in Rs)</span>
        <span style="flex: 0;">₹${Number(enq.total_tariff || 0).toLocaleString()}</span>
      </div>
    </div>

    <div style="padding: 20px 30px;">
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td width="60%" valign="top">
            <p style="margin: 0 0 5px; color: #d97706; font-weight: bold; font-size: 12px;">The above rate includes:</p>
            ${enq.breakfast ? `<p style="margin: 0; font-weight: bold; font-size: 12px;">• ${enq.breakfast}</p>` : ''}
            <p style="margin: 0; font-weight: bold; font-size: 12px;">• Tax</p>

            <div style="background: #a8b5c4; color: #ffffff; padding: 8px; font-size: 10px; font-weight: bold; margin-top: 15px; border-radius: 4px;">
              As per the booking policy, First Night Rent OR 30% of the total rent should be paid as prepayment (Advance Amount).
            </div>

            <h3 style="margin: 15px 0 5px; color: #1e3a5f; font-weight: 900; font-size: 14px;">PAYMENT METHODS:</h3>
            <p style="margin: 0 0 5px; color: #d32f2f; font-weight: bold; font-size: 11px;">Bank Account details for Payment.</p>
            <table width="100%" style="font-size: 11px; color: #444;">
              <tr><td width="40%">Beneficiary Name</td><td><strong>DrizzleDrop Inn</strong></td></tr>
              <tr><td>Account number</td><td><strong>50200013228242</strong></td></tr>
              <tr><td>Account Type</td><td><strong>Current</strong></td></tr>
              <tr><td valign="top">Bank / IFSC</td><td><strong>HDFC BANK / HDFC0001270</strong></td></tr>
            </table>
            <div style="background: #fde8cc; padding: 6px; margin: 10px 0; font-size: 12px; font-weight: bold;">
              GOOGLE PAY / PAYTM : 9962822355
            </div>
          </td>
          <td width="40%" align="center" valign="top">
            <div style="border: 4px solid #1973e8; border-radius: 8px; padding: 10px; width: 160px; background: white;">
               <div style="font-size: 16px; font-weight: bold; color: #1973e8; margin-bottom: 5px;">G Pay</div>
               <div style="font-size: 10px; color: #5f6368; margin-bottom: 8px;">DrizzleDrop Inn</div>
               <img src="${qrCodeUrl}" width="140" height="140" style="display: block; margin: 0 auto;">
               <div style="font-size: 8px; color: #5f6368; margin-top: 5px; word-break: break-all;">9962822355@okbizaxis</div>
            </div>
          </td>
        </tr>
      </table>
    </div>

    <div class="blue-bar" style="margin: 0 30px;">
      NOTE: Once the Payment is done, please message details to +91 9962822355. Get the confirmation receipt.
    </div>

    <div style="padding: 20px 30px; text-align: center;">
      <p style="text-decoration: underline; color: #d32f2f; font-weight: bold; font-size: 12px; margin-bottom: 5px;">Cancellation Policy:</p>
      <p style="color: #d32f2f; font-weight: bold; font-size: 10px; margin: 0;">• Free cancellation until 3 days before arrival.</p>
      <p style="color: #d32f2f; font-weight: bold; font-size: 10px; margin: 2px 0;">• One night charge if cancelled within 3 days.</p>
      <p style="font-size: 10px; margin-top: 5px;">Refund processed within 3-6 business days.</p>
    </div>

    ${buildTimesHtml(enq)}

    <div class="footer">
      <p style="margin: 0; color: #2a7e3b; font-weight: bold; font-size: 18px; font-style: italic;">Thank you for your enquiry!</p>
      <p style="margin: 10px 0; color: #1e3a5f; font-weight: 900; font-size: 16px;">Manager: ${enqBranchContact.managerNumbers}</p>
      <div style="font-size: 10px; color: #666; line-height: 1.5;">
        ${enqBranchContact.addressHtml}<br>
        stay@drizzledropinn.com | www.drizzledropinn.com
      </div>
    </div>
  </div>
</body>
</html>
  `;

    const { emailUser } = getEmailCredentials();
    const result = await sendMailWithFallback({
      from: `"Drizzle Drop Inn" <${emailUser}>`,
      to: enq.guest_email,
      subject: `Quotation & Invoice - ${quoteNo} | DrizzleDrop Inn`,
      html: html,
    });
    return result;
  } catch (error) {
    console.error('Error sending enquiry email:', error);
    return { success: false, error: error.message };
  }
};

exports.verifySMTP = async () => {
  const { emailUser } = getEmailCredentials();
  try {
    const primary = getPrimaryTransporter();
    await primary.verify();
    return { success: true, message: `SMTP verified successfully on primary port 465 for ${emailUser}` };
  } catch (pErr) {
    console.warn(`Primary SMTP verify failed: ${pErr.message}. Checking fallback port 587...`);
    try {
      const fallback = getFallbackTransporter();
      await fallback.verify();
      return { success: true, message: `SMTP verified successfully on fallback port 587 for ${emailUser}` };
    } catch (fErr) {
      return {
        success: false,
        error: `Port 465: ${pErr.message} | Port 587: ${fErr.message}`,
        code: pErr.code || fErr.code,
      };
    }
  }
};

exports.sendTestEmail = async (to) => {
  const { emailUser } = getEmailCredentials();
  const recipient = to || emailUser;
  return await sendMailWithFallback({
    from: `"Drizzle Drop Inn" <${emailUser}>`,
    to: recipient,
    subject: 'Drizzle Drop Inn - SMTP Test Email',
    text: `This is a test email confirming that SMTP is working properly from Drizzle Drop Inn system.\nSent at: ${new Date().toISOString()}`,
  });
};

