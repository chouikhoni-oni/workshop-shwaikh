import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from 'hono/cloudflare-workers'
import { renderer } from './renderer'

type Bindings = {
  DB: D1Database;
}

const app = new Hono<{ Bindings: Bindings }>()

app.use('/api/*', cors())
app.use('/static/*', serveStatic({ root: './public' }))
app.use('/favicon.ico', serveStatic({ path: './favicon.ico', root: './public' }))
app.use(renderer)

// Serve PWA manifest inline (avoids static file routing issues)
app.get('/manifest.json', (c) => {
  return c.json({
    name: 'ورشة شويخ - نظام إدارة تصليح المحركات',
    short_name: 'ورشة شويخ',
    description: 'نظام متكامل لإدارة تصليح المحركات في ورشة شويخ',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0f172a',
    theme_color: '#1e40af',
    lang: 'ar',
    dir: 'rtl',
    icons: [
      { src: '/static/icons/icon-72x72.png', sizes: '72x72', type: 'image/png', purpose: 'any' },
      { src: '/static/icons/icon-96x96.png', sizes: '96x96', type: 'image/png', purpose: 'any' },
      { src: '/static/icons/icon-128x128.png', sizes: '128x128', type: 'image/png', purpose: 'any' },
      { src: '/static/icons/icon-144x144.png', sizes: '144x144', type: 'image/png', purpose: 'any' },
      { src: '/static/icons/icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/static/icons/icon-256x256.png', sizes: '256x256', type: 'image/png', purpose: 'any' },
      { src: '/static/icons/icon-384x384.png', sizes: '384x384', type: 'image/png', purpose: 'any' },
      { src: '/static/icons/icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/static/icons/maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ]
  }, 200, {
    'Content-Type': 'application/manifest+json; charset=utf-8',
    'Cache-Control': 'public, max-age=3600'
  })
})

// ============================
// Helper Functions
// ============================
function generateSessionId(): string {
  return crypto.randomUUID() + '-' + Date.now().toString(36)
}

async function getUserFromSession(db: D1Database, sessionId: string | undefined) {
  if (!sessionId) return null
  const session = await db.prepare(
    'SELECT s.*, u.* FROM sessions s JOIN users u ON s.user_id = u.id WHERE s.id = ? AND s.expires_at > datetime("now")'
  ).bind(sessionId).first()
  return session
}

// ============================
// Authentication APIs
// ============================

// تسجيل الدخول (يدعم اسم المستخدم أو رقم الهاتف)
app.post('/api/auth/login', async (c) => {
  const { username, password } = await c.req.json()

  if (!username || !password) {
    return c.json({ success: false, message: 'الرجاء إدخال اسم المستخدم/الهاتف وكلمة المرور' }, 400)
  }

  // البحث بـ username أو phone
  const user = await c.env.DB.prepare(
    'SELECT * FROM users WHERE (username = ? OR phone = ?) AND password = ?'
  ).bind(username, username, password).first()

  if (!user) {
    return c.json({ success: false, message: 'بيانات الدخول غير صحيحة' }, 401)
  }

  // إنشاء جلسة
  const sessionId = generateSessionId()
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() // 30 يوم

  await c.env.DB.prepare(
    'INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)'
  ).bind(sessionId, user.id, expiresAt).run()

  // حذف كلمة المرور من الإجابة
  delete (user as any).password

  return c.json({ 
    success: true, 
    message: 'تم تسجيل الدخول بنجاح', 
    user, 
    sessionId 
  })
})

// إنشاء حساب جديد (زبون)
app.post('/api/auth/register/customer', async (c) => {
  const { username, password, full_name, phone } = await c.req.json()

  if (!username || !password || !full_name || !phone) {
    return c.json({ success: false, message: 'الرجاء ملء جميع الحقول' }, 400)
  }

  // تحقق من اسم المستخدم
  const existing = await c.env.DB.prepare(
    'SELECT id FROM users WHERE username = ?'
  ).bind(username).first()

  if (existing) {
    return c.json({ success: false, message: 'اسم المستخدم موجود مسبقاً' }, 400)
  }

  const result = await c.env.DB.prepare(
    'INSERT INTO users (username, password, full_name, phone, user_type) VALUES (?, ?, ?, ?, ?)'
  ).bind(username, password, full_name, phone, 'customer').run()

  return c.json({ 
    success: true, 
    message: 'تم إنشاء الحساب بنجاح', 
    userId: result.meta.last_row_id 
  })
})

// إنشاء حساب فني (للمدير فقط)
app.post('/api/auth/register/technician', async (c) => {
  const sessionId = c.req.header('X-Session-Id')
  const currentUser = await getUserFromSession(c.env.DB, sessionId || undefined) as any

  if (!currentUser || currentUser.user_type !== 'manager') {
    return c.json({ success: false, message: 'صلاحية المدير مطلوبة لإضافة فني' }, 403)
  }

  const { username, password, full_name, phone, experience_years, specialty } = await c.req.json()

  if (!username || !password || !full_name || !phone || !specialty) {
    return c.json({ success: false, message: 'الرجاء ملء جميع الحقول' }, 400)
  }

  const existing = await c.env.DB.prepare(
    'SELECT id FROM users WHERE username = ?'
  ).bind(username).first()

  if (existing) {
    return c.json({ success: false, message: 'اسم المستخدم موجود مسبقاً' }, 400)
  }

  const result = await c.env.DB.prepare(
    'INSERT INTO users (username, password, full_name, phone, user_type, experience_years, specialty) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).bind(username, password, full_name, phone, 'technician', experience_years || 0, specialty).run()

  return c.json({ 
    success: true, 
    message: 'تم إنشاء حساب الفني بنجاح', 
    userId: result.meta.last_row_id 
  })
})

// ============================
// إدارة المستخدمين (للمدير فقط)
// ============================

// تعديل ملف مستخدم (المدير يعدل أي ملف، الزبون والفني لا يستطيعون)
app.put('/api/users/:id', async (c) => {
  const sessionId = c.req.header('X-Session-Id')
  const currentUser = await getUserFromSession(c.env.DB, sessionId || undefined) as any

  if (!currentUser) {
    return c.json({ success: false, message: 'يجب تسجيل الدخول' }, 401)
  }

  // فقط المدير يستطيع التعديل
  if (currentUser.user_type !== 'manager') {
    return c.json({ success: false, message: 'صلاحية المدير مطلوبة للتعديل' }, 403)
  }

  const id = c.req.param('id')
  const { full_name, phone, username, password, experience_years, specialty } = await c.req.json()

  // جلب المستخدم
  const target = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first() as any
  if (!target) {
    return c.json({ success: false, message: 'المستخدم غير موجود' }, 404)
  }

  // التحقق من اسم المستخدم إن تغيّر
  if (username && username !== target.username) {
    const existing = await c.env.DB.prepare('SELECT id FROM users WHERE username = ? AND id != ?').bind(username, id).first()
    if (existing) {
      return c.json({ success: false, message: 'اسم المستخدم موجود مسبقاً' }, 400)
    }
  }

  // بناء الاستعلام بناءً على الحقول المقدمة
  const updates: string[] = []
  const params: any[] = []
  if (full_name !== undefined) { updates.push('full_name = ?'); params.push(full_name) }
  if (phone !== undefined) { updates.push('phone = ?'); params.push(phone) }
  if (username !== undefined) { updates.push('username = ?'); params.push(username) }
  if (password) { updates.push('password = ?'); params.push(password) }
  if (target.user_type === 'technician') {
    if (experience_years !== undefined) { updates.push('experience_years = ?'); params.push(experience_years) }
    if (specialty !== undefined) { updates.push('specialty = ?'); params.push(specialty) }
  }
  if (updates.length === 0) {
    return c.json({ success: false, message: 'لا توجد تعديلات' }, 400)
  }
  params.push(id)
  await c.env.DB.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).bind(...params).run()
  return c.json({ success: true, message: 'تم تحديث الملف بنجاح' })
})

// حذف مستخدم (للمدير فقط)
app.delete('/api/users/:id', async (c) => {
  const sessionId = c.req.header('X-Session-Id')
  const currentUser = await getUserFromSession(c.env.DB, sessionId || undefined) as any

  if (!currentUser) {
    return c.json({ success: false, message: 'يجب تسجيل الدخول' }, 401)
  }
  if (currentUser.user_type !== 'manager') {
    return c.json({ success: false, message: 'صلاحية المدير مطلوبة للحذف' }, 403)
  }

  const id = c.req.param('id')

  // منع حذف المدير لنفسه
  if (parseInt(id) === currentUser.id) {
    return c.json({ success: false, message: 'لا يمكنك حذف حسابك' }, 400)
  }

  const target = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first() as any
  if (!target) {
    return c.json({ success: false, message: 'المستخدم غير موجود' }, 404)
  }

  await c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id).run()
  await c.env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id).run()

  return c.json({ success: true, message: 'تم حذف المستخدم بنجاح' })
})

// إضافة زبون (للمدير فقط - يستخدم نفس endpoint التسجيل لكن مع التحقق)
app.post('/api/users/customer', async (c) => {
  const sessionId = c.req.header('X-Session-Id')
  const currentUser = await getUserFromSession(c.env.DB, sessionId || undefined) as any

  if (!currentUser || currentUser.user_type !== 'manager') {
    return c.json({ success: false, message: 'صلاحية المدير مطلوبة' }, 403)
  }

  const { username, password, full_name, phone } = await c.req.json()

  if (!username || !password || !full_name || !phone) {
    return c.json({ success: false, message: 'الرجاء ملء جميع الحقول' }, 400)
  }

  const existing = await c.env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(username).first()
  if (existing) {
    return c.json({ success: false, message: 'اسم المستخدم موجود مسبقاً' }, 400)
  }

  const result = await c.env.DB.prepare(
    'INSERT INTO users (username, password, full_name, phone, user_type) VALUES (?, ?, ?, ?, ?)'
  ).bind(username, password, full_name, phone, 'customer').run()

  return c.json({ success: true, message: 'تم إضافة الزبون بنجاح', userId: result.meta.last_row_id })
})

// تسجيل الخروج
app.post('/api/auth/logout', async (c) => {
  const sessionId = c.req.header('X-Session-Id')
  if (sessionId) {
    await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(sessionId).run()
  }
  return c.json({ success: true, message: 'تم تسجيل الخروج' })
})

// الحصول على الجلسة الحالية
app.get('/api/auth/me', async (c) => {
  const sessionId = c.req.header('X-Session-Id')
  const user = await getUserFromSession(c.env.DB, sessionId || undefined)
  
  if (!user) {
    return c.json({ success: false, message: 'لم يتم تسجيل الدخول' }, 401)
  }

  delete (user as any).password
  return c.json({ success: true, user })
})

// ============================
// Users APIs (للمصلحين/المدراء)
// ============================

// جلب جميع الزبائن
app.get('/api/users/customers', async (c) => {
  const search = c.req.query('search') || ''
  
  let query = 'SELECT id, username, full_name, phone, created_at FROM users WHERE user_type = ?'
  const params: any[] = ['customer']
  
  if (search) {
    query += ' AND (full_name LIKE ? OR phone LIKE ? OR username LIKE ?)'
    params.push(`%${search}%`, `%${search}%`, `%${search}%`)
  }
  query += ' ORDER BY created_at DESC'

  const result = await c.env.DB.prepare(query).bind(...params).all()
  return c.json({ success: true, customers: result.results })
})

// جلب جميع الفنيين
app.get('/api/users/technicians', async (c) => {
  const result = await c.env.DB.prepare(
    'SELECT id, username, full_name, phone, experience_years, specialty FROM users WHERE user_type IN (?, ?) ORDER BY created_at DESC'
  ).bind('technician', 'manager').all()
  return c.json({ success: true, technicians: result.results })
})

// ============================
// Pumps APIs
// ============================

// جلب جميع المحركات (للمصلحين)
app.get('/api/pumps', async (c) => {
  const status = c.req.query('status')
  const customerId = c.req.query('customer_id')

  let query = `
    SELECT p.*, 
           c.full_name as customer_name, c.phone as customer_phone,
           t.full_name as technician_name
    FROM pumps p
    LEFT JOIN users c ON p.customer_id = c.id
    LEFT JOIN users t ON p.technician_id = t.id
    WHERE 1=1
  `
  const params: any[] = []

  if (status) {
    query += ' AND p.status = ?'
    params.push(status)
  }
  if (customerId) {
    query += ' AND p.customer_id = ?'
    params.push(customerId)
  }
  query += ' ORDER BY p.entry_date DESC'

  const result = await c.env.DB.prepare(query).bind(...params).all()
  return c.json({ success: true, pumps: result.results })
})

// جلب محرك واحد بالتفاصيل
app.get('/api/pumps/:id', async (c) => {
  const id = c.req.param('id')
  
  const pump = await c.env.DB.prepare(`
    SELECT p.*, 
           c.full_name as customer_name, c.phone as customer_phone, c.id as customer_id,
           t.full_name as technician_name
    FROM pumps p
    LEFT JOIN users c ON p.customer_id = c.id
    LEFT JOIN users t ON p.technician_id = t.id
    WHERE p.id = ?
  `).bind(id).first()

  if (!pump) {
    return c.json({ success: false, message: 'المحرك غير موجود' }, 404)
  }

  // جلب قطع الغيار
  const parts = await c.env.DB.prepare(
    'SELECT * FROM spare_parts WHERE pump_id = ? ORDER BY created_at'
  ).bind(id).all()

  return c.json({ success: true, pump, spare_parts: parts.results })
})

// إضافة محرك جديد (للمصلح)
app.post('/api/pumps', async (c) => {
  const data = await c.req.json()
  const {
    customer_id, technician_id, pump_name, pump_type, power,
    fault_description, fault_images, estimated_price,
    expected_delivery_date, spare_parts
  } = data

  if (!customer_id || !pump_name || !pump_type) {
    return c.json({ success: false, message: 'الحقول الإلزامية ناقصة (الزبون، اسم المحرك، النوع)' }, 400)
  }

  const result = await c.env.DB.prepare(`
    INSERT INTO pumps 
      (customer_id, technician_id, pump_name, pump_type, power, fault_description, 
       fault_images, estimated_price, expected_delivery_date, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    customer_id, 
    technician_id || null, 
    pump_name, 
    pump_type, 
    power || '',
    fault_description || '', 
    fault_images ? JSON.stringify(fault_images) : null, 
    estimated_price || 0,
    expected_delivery_date || null, 
    'unrepaired'
  ).run()

  const pumpId = result.meta.last_row_id

  // إضافة قطع الغيار
  if (spare_parts && Array.isArray(spare_parts)) {
    for (const part of spare_parts) {
      if (part.part_name) {
        await c.env.DB.prepare(`
          INSERT INTO spare_parts (pump_id, part_name, quantity, is_available, price)
          VALUES (?, ?, ?, ?, ?)
        `).bind(
          pumpId, 
          part.part_name, 
          part.quantity || 1,
          part.is_available !== undefined ? (part.is_available ? 1 : 0) : 1, 
          part.price || 0
        ).run()
      }
    }
  }

  // إضافة إشعار للزبون
  await c.env.DB.prepare(`
    INSERT INTO notifications (user_id, pump_id, title, message, notification_type)
    VALUES (?, ?, ?, ?, ?)
  `).bind(
    customer_id, 
    pumpId,
    'تم استلام محركك',
    `تم تسجيل محركك (${pump_name} - ${pump_type}) في الورشة وستبدأ عملية التصليح قريباً`,
    'info'
  ).run()

  return c.json({ success: true, message: 'تم إضافة المحرك بنجاح', pumpId })
})

// تحديث حالة المحرك
app.put('/api/pumps/:id/status', async (c) => {
  const id = c.req.param('id')
  const { status, used_parts, actual_price } = await c.req.json()

  const pump = await c.env.DB.prepare('SELECT * FROM pumps WHERE id = ?').bind(id).first() as any
  if (!pump) {
    return c.json({ success: false, message: 'المحرك غير موجود' }, 404)
  }

  if (status === 'ready') {
    if (!actual_price || actual_price <= 0) {
      return c.json({ success: false, message: 'الرجاء إدخال السعر النهائي' }, 400)
    }
    await c.env.DB.prepare(`
      UPDATE pumps SET status = ?, used_parts = ?, actual_price = ?, repair_date = datetime('now')
      WHERE id = ?
    `).bind(status, used_parts || '', actual_price, id).run()

    await c.env.DB.prepare(`
      INSERT INTO notifications (user_id, pump_id, title, message, notification_type)
      VALUES (?, ?, ?, ?, ?)
    `).bind(
      pump.customer_id, id,
      'محركك جاهز',
      `تم الانتهاء من تصليح محركك (${pump.pump_name})، السعر النهائي: ${actual_price.toLocaleString()} د.ج`,
      'success'
    ).run()
  } else {
    await c.env.DB.prepare('UPDATE pumps SET status = ? WHERE id = ?').bind(status, id).run()
  }

  return c.json({ success: true, message: 'تم تحديث الحالة' })
})

// تسليم المحرك
app.put('/api/pumps/:id/deliver', async (c) => {
  const id = c.req.param('id')
  const { payment_status } = await c.req.json()

  if (!['paid', 'debt'].includes(payment_status)) {
    return c.json({ success: false, message: 'نوع الدفع غير صحيح' }, 400)
  }

  const pump = await c.env.DB.prepare('SELECT * FROM pumps WHERE id = ?').bind(id).first() as any
  if (!pump) {
    return c.json({ success: false, message: 'المحرك غير موجود' }, 404)
  }

  await c.env.DB.prepare(`
    UPDATE pumps SET status = 'delivered', delivery_date = datetime('now'), payment_status = ?
    WHERE id = ?
  `).bind(payment_status, id).run()

  // إذا دين، أضف للديون
  if (payment_status === 'debt') {
    await c.env.DB.prepare(`
      INSERT INTO debts (customer_id, pump_id, total_amount, paid_amount, remaining_amount)
      VALUES (?, ?, ?, ?, ?)
    `).bind(pump.customer_id, id, pump.actual_price, 0, pump.actual_price).run()
  }

  await c.env.DB.prepare(`
    INSERT INTO notifications (user_id, pump_id, title, message, notification_type)
    VALUES (?, ?, ?, ?, ?)
  `).bind(
    pump.customer_id, id,
    'تم تسليم محركك',
    `تم تسليم محركك (${pump.pump_name}) - ${payment_status === 'paid' ? 'مدفوع' : 'بالدين'}`,
    payment_status === 'paid' ? 'success' : 'warning'
  ).run()

  return c.json({ success: true, message: 'تم التسليم بنجاح' })
})

// حذف محرك
app.delete('/api/pumps/:id', async (c) => {
  const id = c.req.param('id')
  await c.env.DB.prepare('DELETE FROM spare_parts WHERE pump_id = ?').bind(id).run()
  await c.env.DB.prepare('DELETE FROM pumps WHERE id = ?').bind(id).run()
  return c.json({ success: true, message: 'تم الحذف' })
})

// ============================
// Spare Parts APIs
// ============================

// جلب قطع غيار محرك
app.get('/api/spare-parts/:pump_id', async (c) => {
  const pumpId = c.req.param('pump_id')
  const result = await c.env.DB.prepare(
    'SELECT * FROM spare_parts WHERE pump_id = ? ORDER BY created_at'
  ).bind(pumpId).all()
  return c.json({ success: true, parts: result.results })
})

// إضافة قطعة غيار
app.post('/api/spare-parts', async (c) => {
  const { pump_id, part_name, quantity, is_available, price } = await c.req.json()

  if (!pump_id || !part_name) {
    return c.json({ success: false, message: 'الحقول ناقصة' }, 400)
  }

  const result = await c.env.DB.prepare(`
    INSERT INTO spare_parts (pump_id, part_name, quantity, is_available, price)
    VALUES (?, ?, ?, ?, ?)
  `).bind(pump_id, part_name, quantity || 1, is_available ? 1 : 0, price || 0).run()

  return c.json({ success: true, partId: result.meta.last_row_id })
})

// تحديث قطعة غيار
app.put('/api/spare-parts/:id', async (c) => {
  const id = c.req.param('id')
  const { part_name, quantity, is_available, price } = await c.req.json()

  await c.env.DB.prepare(`
    UPDATE spare_parts SET part_name = ?, quantity = ?, is_available = ?, price = ?
    WHERE id = ?
  `).bind(part_name, quantity, is_available ? 1 : 0, price, id).run()

  return c.json({ success: true })
})

// حذف قطعة غيار
app.delete('/api/spare-parts/:id', async (c) => {
  const id = c.req.param('id')
  await c.env.DB.prepare('DELETE FROM spare_parts WHERE id = ?').bind(id).run()
  return c.json({ success: true })
})

// ============================
// Messages APIs
// ============================

// جلب المحادثات لمستخدم
app.get('/api/messages/conversations/:user_id', async (c) => {
  const userId = c.req.param('user_id')
  
  const result = await c.env.DB.prepare(`
    SELECT 
      CASE WHEN sender_id = ? THEN receiver_id ELSE sender_id END as other_user_id,
      u.full_name as other_user_name,
      u.user_type as other_user_type,
      MAX(m.created_at) as last_message_date,
      (SELECT message_text FROM messages 
       WHERE (sender_id = ? AND receiver_id = u.id) OR (sender_id = u.id AND receiver_id = ?)
       ORDER BY created_at DESC LIMIT 1) as last_message,
      (SELECT COUNT(*) FROM messages 
       WHERE receiver_id = ? AND sender_id = u.id AND is_read = 0) as unread_count
    FROM messages m
    JOIN users u ON u.id = (CASE WHEN m.sender_id = ? THEN m.receiver_id ELSE m.sender_id END)
    WHERE m.sender_id = ? OR m.receiver_id = ?
    GROUP BY other_user_id
    ORDER BY last_message_date DESC
  `).bind(userId, userId, userId, userId, userId, userId, userId).all()

  return c.json({ success: true, conversations: result.results })
})

// جلب رسائل بين مستخدمين
app.get('/api/messages/:user1/:user2', async (c) => {
  const user1 = c.req.param('user1')
  const user2 = c.req.param('user2')
  const pumpId = c.req.query('pump_id')

  let query = `
    SELECT m.*, u.full_name as sender_name 
    FROM messages m JOIN users u ON m.sender_id = u.id
    WHERE ((m.sender_id = ? AND m.receiver_id = ?) OR (m.sender_id = ? AND m.receiver_id = ?))
  `
  const params: any[] = [user1, user2, user2, user1]

  if (pumpId) {
    query += ' AND m.pump_id = ?'
    params.push(pumpId)
  }
  query += ' ORDER BY m.created_at ASC'

  const result = await c.env.DB.prepare(query).bind(...params).all()

  // تحديد الرسائل كمقروءة
  await c.env.DB.prepare(
    'UPDATE messages SET is_read = 1 WHERE receiver_id = ? AND sender_id = ?'
  ).bind(user1, user2).run()

  return c.json({ success: true, messages: result.results })
})

// إرسال رسالة
app.post('/api/messages', async (c) => {
  const { sender_id, receiver_id, pump_id, message_text, image_url } = await c.req.json()

  if (!sender_id || !receiver_id || (!message_text && !image_url)) {
    return c.json({ success: false, message: 'الحقول ناقصة' }, 400)
  }

  const result = await c.env.DB.prepare(`
    INSERT INTO messages (sender_id, receiver_id, pump_id, message_text, image_url)
    VALUES (?, ?, ?, ?, ?)
  `).bind(sender_id, receiver_id, pump_id || null, message_text || '', image_url || null).run()

  return c.json({ success: true, messageId: result.meta.last_row_id })
})

// عدد الرسائل غير المقروءة
app.get('/api/messages/unread/:user_id', async (c) => {
  const userId = c.req.param('user_id')
  const result = await c.env.DB.prepare(
    'SELECT COUNT(*) as count FROM messages WHERE receiver_id = ? AND is_read = 0'
  ).bind(userId).first() as any
  return c.json({ success: true, count: result?.count || 0 })
})

// ============================
// Notifications APIs
// ============================

app.get('/api/notifications/:user_id', async (c) => {
  const userId = c.req.param('user_id')
  const limit = parseInt(c.req.query('limit') || '50')
  const onlyUnread = c.req.query('unread') === '1'

  let query = 'SELECT * FROM notifications WHERE user_id = ?'
  const params: any[] = [userId]
  if (onlyUnread) query += ' AND is_read = 0'
  query += ' ORDER BY created_at DESC LIMIT ?'
  params.push(limit)

  const result = await c.env.DB.prepare(query).bind(...params).all()
  return c.json({ success: true, notifications: result.results })
})

// عدّاد الإشعارات غير المقروءة
app.get('/api/notifications/unread-count/:user_id', async (c) => {
  const userId = c.req.param('user_id')
  const result = await c.env.DB.prepare(
    'SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0'
  ).bind(userId).first() as any
  return c.json({ success: true, count: result?.count || 0 })
})

// ملخّص الإشعارات (آخر 5 غير مقروءة + العدد الكلي)
app.get('/api/notifications/summary/:user_id', async (c) => {
  const userId = c.req.param('user_id')
  const recent = await c.env.DB.prepare(
    'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 10'
  ).bind(userId).all()
  const unreadResult = await c.env.DB.prepare(
    'SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0'
  ).bind(userId).first() as any
  return c.json({
    success: true,
    notifications: recent.results,
    unread_count: unreadResult?.count || 0,
  })
})

app.put('/api/notifications/:id/read', async (c) => {
  const id = c.req.param('id')
  await c.env.DB.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').bind(id).run()
  return c.json({ success: true })
})

app.put('/api/notifications/read-all/:user_id', async (c) => {
  const userId = c.req.param('user_id')
  await c.env.DB.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').bind(userId).run()
  return c.json({ success: true })
})

// حذف إشعار
app.delete('/api/notifications/:id', async (c) => {
  const id = c.req.param('id')
  await c.env.DB.prepare('DELETE FROM notifications WHERE id = ?').bind(id).run()
  return c.json({ success: true })
})

// حذف جميع الإشعارات المقروءة
app.delete('/api/notifications/clear-read/:user_id', async (c) => {
  const userId = c.req.param('user_id')
  await c.env.DB.prepare('DELETE FROM notifications WHERE user_id = ? AND is_read = 1').bind(userId).run()
  return c.json({ success: true })
})

// إرسال إشعار يدوي (للمدير/الفني)
app.post('/api/notifications/send', async (c) => {
  const { user_id, title, message, notification_type, priority, icon, pump_id, action_url } = await c.req.json()
  if (!user_id || !title || !message) {
    return c.json({ success: false, message: 'الحقول ناقصة' }, 400)
  }
  await c.env.DB.prepare(`
    INSERT INTO notifications (user_id, pump_id, title, message, notification_type, priority, icon, action_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    user_id, pump_id || null, title, message,
    notification_type || 'info',
    priority || 'normal',
    icon || null,
    action_url || null
  ).run()
  return c.json({ success: true, message: 'تم إرسال الإشعار' })
})

// ============================
// Debts APIs
// ============================

// معالجة التذكيرات التلقائية (دالة مساعدة)
async function processDueReminders(db: D1Database) {
  const dueReminders = await db.prepare(`
    SELECT d.*, u.full_name as customer_name, p.pump_name
    FROM debts d
    JOIN users u ON d.customer_id = u.id
    LEFT JOIN pumps p ON d.pump_id = p.id
    WHERE d.reminder_enabled = 1
      AND d.remaining_amount > 0
      AND d.next_reminder_date IS NOT NULL
      AND d.next_reminder_date <= datetime('now')
  `).all() as any

  let sentCount = 0
  for (const debt of (dueReminders.results || [])) {
    await db.prepare(`
      INSERT INTO notifications (user_id, pump_id, title, message, notification_type, priority, icon)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(
      debt.customer_id,
      debt.pump_id,
      `🔔 تذكير ${debt.reminder_frequency === 'weekly' ? 'أسبوعي' : 'شهري'} بالدين`,
      `لديك دين متبقٍ بقيمة ${debt.remaining_amount.toLocaleString()} د.ج${debt.pump_name ? ` (المحرك: ${debt.pump_name})` : ''}. يُرجى التسديد في أقرب وقت ممكن.`,
      'warning',
      'high',
      'money-bill-wave'
    ).run()

    await db.prepare(`
      INSERT INTO debt_reminders_log (debt_id, customer_id, amount_remaining, reminder_type)
      VALUES (?, ?, ?, ?)
    `).bind(debt.id, debt.customer_id, debt.remaining_amount, debt.reminder_frequency).run()

    const nextDate = new Date()
    if (debt.reminder_frequency === 'weekly') {
      nextDate.setDate(nextDate.getDate() + 7)
    } else if (debt.reminder_frequency === 'monthly') {
      nextDate.setMonth(nextDate.getMonth() + 1)
    }

    await db.prepare(`
      UPDATE debts SET last_reminder_date = datetime('now'), next_reminder_date = ? WHERE id = ?
    `).bind(nextDate.toISOString(), debt.id).run()
    sentCount++
  }
  return sentCount
}

app.get('/api/debts', async (c) => {
  // تشغيل التذكيرات المستحقة تلقائياً عند الاستعلام (بدلاً من Cron)
  try { await processDueReminders(c.env.DB) } catch (e) {}

  const customerId = c.req.query('customer_id')
  let query = `
    SELECT d.*, u.full_name as customer_name, u.phone as customer_phone, p.pump_name
    FROM debts d
    JOIN users u ON d.customer_id = u.id
    LEFT JOIN pumps p ON d.pump_id = p.id
    WHERE d.remaining_amount > 0
  `
  const params: any[] = []
  if (customerId) {
    query += ' AND d.customer_id = ?'
    params.push(customerId)
  }
  query += ' ORDER BY d.created_at DESC'

  const result = await c.env.DB.prepare(query).bind(...params).all()
  return c.json({ success: true, debts: result.results })
})

// إعداد تذكير للدين
app.put('/api/debts/:id/reminder', async (c) => {
  const id = c.req.param('id')
  const { reminder_frequency, reminder_day, reminder_enabled } = await c.req.json()

  if (!['none', 'weekly', 'monthly'].includes(reminder_frequency)) {
    return c.json({ success: false, message: 'نوع التذكير غير صحيح' }, 400)
  }

  // حساب تاريخ التذكير التالي
  let nextDate: Date | null = null
  if (reminder_enabled && reminder_frequency !== 'none') {
    nextDate = new Date()
    if (reminder_frequency === 'weekly') {
      // اليوم المحدد من الأسبوع (0 = الأحد، 6 = السبت)
      const targetDay = reminder_day ?? 0
      const currentDay = nextDate.getDay()
      let daysToAdd = (targetDay - currentDay + 7) % 7
      if (daysToAdd === 0) daysToAdd = 7
      nextDate.setDate(nextDate.getDate() + daysToAdd)
    } else if (reminder_frequency === 'monthly') {
      // اليوم المحدد من الشهر (1-31)
      const targetDay = reminder_day ?? 1
      nextDate.setMonth(nextDate.getMonth() + 1)
      nextDate.setDate(Math.min(targetDay, 28)) // حماية من شباط
    }
  }

  await c.env.DB.prepare(`
    UPDATE debts
    SET reminder_frequency = ?, reminder_day = ?, reminder_enabled = ?, next_reminder_date = ?
    WHERE id = ?
  `).bind(
    reminder_frequency,
    reminder_day ?? 1,
    reminder_enabled ? 1 : 0,
    nextDate ? nextDate.toISOString() : null,
    id
  ).run()

  return c.json({ success: true, message: 'تم حفظ إعدادات التذكير', next_reminder: nextDate?.toISOString() })
})

// إرسال تذكير يدوي لدين معين
app.post('/api/debts/:id/send-reminder', async (c) => {
  const id = c.req.param('id')
  const debt = await c.env.DB.prepare(`
    SELECT d.*, u.full_name as customer_name, p.pump_name
    FROM debts d
    JOIN users u ON d.customer_id = u.id
    LEFT JOIN pumps p ON d.pump_id = p.id
    WHERE d.id = ?
  `).bind(id).first() as any

  if (!debt) return c.json({ success: false, message: 'الدين غير موجود' }, 404)
  if (debt.remaining_amount <= 0) return c.json({ success: false, message: 'لا يوجد دين متبقٍ' }, 400)

  // إضافة إشعار للزبون
  await c.env.DB.prepare(`
    INSERT INTO notifications (user_id, pump_id, title, message, notification_type, priority, icon)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).bind(
    debt.customer_id,
    debt.pump_id,
    '🔔 تذكير بالدين المستحق',
    `لديك دين متبقٍ بقيمة ${debt.remaining_amount.toLocaleString()} د.ج${debt.pump_name ? ` بخصوص المحرك: ${debt.pump_name}` : ''}. يُرجى التسديد في أقرب وقت.`,
    'warning',
    'high',
    'money-bill-wave'
  ).run()

  // تسجيل في سجل التذكيرات
  await c.env.DB.prepare(`
    INSERT INTO debt_reminders_log (debt_id, customer_id, amount_remaining, reminder_type)
    VALUES (?, ?, ?, ?)
  `).bind(id, debt.customer_id, debt.remaining_amount, 'manual').run()

  // تحديث تاريخ آخر تذكير
  await c.env.DB.prepare(
    'UPDATE debts SET last_reminder_date = datetime("now") WHERE id = ?'
  ).bind(id).run()

  return c.json({ success: true, message: 'تم إرسال التذكير للزبون' })
})

// معالجة التذكيرات التلقائية المستحقة (يُستدعى من الواجهة أو Cron)
app.post('/api/debts/process-reminders', async (c) => {
  // جلب جميع الديون التي حان موعد تذكيرها
  const dueReminders = await c.env.DB.prepare(`
    SELECT d.*, u.full_name as customer_name, p.pump_name
    FROM debts d
    JOIN users u ON d.customer_id = u.id
    LEFT JOIN pumps p ON d.pump_id = p.id
    WHERE d.reminder_enabled = 1
      AND d.remaining_amount > 0
      AND d.next_reminder_date IS NOT NULL
      AND d.next_reminder_date <= datetime('now')
  `).all() as any

  let sentCount = 0
  for (const debt of (dueReminders.results || [])) {
    // إرسال إشعار
    await c.env.DB.prepare(`
      INSERT INTO notifications (user_id, pump_id, title, message, notification_type, priority, icon)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(
      debt.customer_id,
      debt.pump_id,
      `🔔 تذكير ${debt.reminder_frequency === 'weekly' ? 'أسبوعي' : 'شهري'} بالدين`,
      `لديك دين متبقٍ بقيمة ${debt.remaining_amount.toLocaleString()} د.ج${debt.pump_name ? ` (المحرك: ${debt.pump_name})` : ''}. يُرجى التسديد في أقرب وقت ممكن.`,
      'warning',
      'high',
      'money-bill-wave'
    ).run()

    await c.env.DB.prepare(`
      INSERT INTO debt_reminders_log (debt_id, customer_id, amount_remaining, reminder_type)
      VALUES (?, ?, ?, ?)
    `).bind(debt.id, debt.customer_id, debt.remaining_amount, debt.reminder_frequency).run()

    // حساب التاريخ التالي
    const nextDate = new Date()
    if (debt.reminder_frequency === 'weekly') {
      nextDate.setDate(nextDate.getDate() + 7)
    } else if (debt.reminder_frequency === 'monthly') {
      nextDate.setMonth(nextDate.getMonth() + 1)
    }

    await c.env.DB.prepare(`
      UPDATE debts SET last_reminder_date = datetime('now'), next_reminder_date = ? WHERE id = ?
    `).bind(nextDate.toISOString(), debt.id).run()
    sentCount++
  }

  return c.json({ success: true, sent_count: sentCount, message: `تم إرسال ${sentCount} تذكير` })
})

// جلب سجل التذكيرات
app.get('/api/debts/:id/reminders-log', async (c) => {
  const id = c.req.param('id')
  const result = await c.env.DB.prepare(`
    SELECT * FROM debt_reminders_log WHERE debt_id = ? ORDER BY sent_at DESC LIMIT 20
  `).bind(id).all()
  return c.json({ success: true, logs: result.results })
})

app.post('/api/debts/:id/pay', async (c) => {
  const id = c.req.param('id')
  const { amount, notes } = await c.req.json()

  const debt = await c.env.DB.prepare('SELECT * FROM debts WHERE id = ?').bind(id).first() as any
  if (!debt) {
    return c.json({ success: false, message: 'الدين غير موجود' }, 404)
  }
  if (amount > debt.remaining_amount) {
    return c.json({ success: false, message: 'المبلغ أكبر من المتبقي' }, 400)
  }

  await c.env.DB.prepare(`
    INSERT INTO debt_payments (debt_id, amount, notes) VALUES (?, ?, ?)
  `).bind(id, amount, notes || '').run()

  await c.env.DB.prepare(`
    UPDATE debts SET paid_amount = paid_amount + ?, remaining_amount = remaining_amount - ?
    WHERE id = ?
  `).bind(amount, amount, id).run()

  await c.env.DB.prepare(`
    INSERT INTO notifications (user_id, title, message, notification_type)
    VALUES (?, ?, ?, ?)
  `).bind(
    debt.customer_id,
    'تم تسديد دفعة',
    `تم تسديد دفعة بمبلغ ${amount.toLocaleString()} د.ج`,
    'success'
  ).run()

  return c.json({ success: true, message: 'تم التسديد' })
})

// ============================
// Stats APIs (للوحة التحكم)
// ============================

app.get('/api/stats/dashboard', async (c) => {
  const totalPumps = await c.env.DB.prepare('SELECT COUNT(*) as cnt FROM pumps').first() as any
  const unrepaired = await c.env.DB.prepare("SELECT COUNT(*) as cnt FROM pumps WHERE status = 'unrepaired'").first() as any
  const inProgress = await c.env.DB.prepare("SELECT COUNT(*) as cnt FROM pumps WHERE status = 'in_progress'").first() as any
  const ready = await c.env.DB.prepare("SELECT COUNT(*) as cnt FROM pumps WHERE status = 'ready'").first() as any
  const delivered = await c.env.DB.prepare("SELECT COUNT(*) as cnt FROM pumps WHERE status = 'delivered'").first() as any
  const totalCustomers = await c.env.DB.prepare("SELECT COUNT(*) as cnt FROM users WHERE user_type = 'customer'").first() as any
  const totalDebt = await c.env.DB.prepare('SELECT SUM(remaining_amount) as total FROM debts WHERE remaining_amount > 0').first() as any
  const totalRevenue = await c.env.DB.prepare("SELECT SUM(actual_price) as total FROM pumps WHERE status = 'delivered' AND payment_status = 'paid'").first() as any

  return c.json({
    success: true,
    stats: {
      total_pumps: totalPumps?.cnt || 0,
      unrepaired: unrepaired?.cnt || 0,
      in_progress: inProgress?.cnt || 0,
      ready: ready?.cnt || 0,
      delivered: delivered?.cnt || 0,
      total_customers: totalCustomers?.cnt || 0,
      total_debt: totalDebt?.total || 0,
      total_revenue: totalRevenue?.total || 0,
    }
  })
})

// إحصائيات زبون
app.get('/api/stats/customer/:id', async (c) => {
  const id = c.req.param('id')
  const total = await c.env.DB.prepare('SELECT COUNT(*) as cnt FROM pumps WHERE customer_id = ?').bind(id).first() as any
  const ready = await c.env.DB.prepare("SELECT COUNT(*) as cnt FROM pumps WHERE customer_id = ? AND status = 'ready'").bind(id).first() as any
  const inRepair = await c.env.DB.prepare("SELECT COUNT(*) as cnt FROM pumps WHERE customer_id = ? AND status IN ('unrepaired', 'in_progress')").bind(id).first() as any
  const delivered = await c.env.DB.prepare("SELECT COUNT(*) as cnt FROM pumps WHERE customer_id = ? AND status = 'delivered'").bind(id).first() as any
  const debt = await c.env.DB.prepare('SELECT SUM(remaining_amount) as total FROM debts WHERE customer_id = ?').bind(id).first() as any

  return c.json({
    success: true,
    stats: {
      total: total?.cnt || 0,
      ready: ready?.cnt || 0,
      in_repair: inRepair?.cnt || 0,
      delivered: delivered?.cnt || 0,
      debt: debt?.total || 0,
    }
  })
})

// ============================
// Frontend Route
// ============================
app.get('/', (c) => {
  return c.render(<div id="app"></div>)
})

export default app
