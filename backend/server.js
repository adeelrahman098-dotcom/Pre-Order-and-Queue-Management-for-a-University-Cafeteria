import express from 'express'
import cors from 'cors'
import mysql from 'mysql2/promise'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'

const required = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME']
const missing = required.filter(key => !process.env[key])
if (missing.length) {
  console.error(`\nMissing database configuration: ${missing.join(', ')}`)
  console.error('Copy .env.example to .env and set your MySQL connection values, then run the command again.\n')
  process.exit(1)
}

const databaseOptions = {
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  allowPublicKeyRetrieval: true,
  multipleStatements: true
}
let setup
try {
  setup = await mysql.createConnection(databaseOptions)
} catch (error) {
  console.error(`\nCannot connect to MySQL at ${databaseOptions.host}:${databaseOptions.port} as "${databaseOptions.user}": ${error.code || error.message}`)
  console.error('Start MySQL and check DB_HOST / DB_USER / DB_PASSWORD in .env, then run "npm run api" again.\n')
  process.exit(1)
}
await setup.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME.replace(/`/g, '``')}\``)
await setup.end()

const db = await mysql.createPool({ ...databaseOptions, database: process.env.DB_NAME, connectionLimit: 10 })
await db.query(`
  CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    name VARCHAR(80) NOT NULL,
    role ENUM('student','staff','vendor','admin') NOT NULL
  );
  CREATE TABLE IF NOT EXISTS vendors (
    id CHAR(1) PRIMARY KEY,
    name VARCHAR(60) NOT NULL,
    capacity INT NOT NULL DEFAULT 5
  );
  CREATE TABLE IF NOT EXISTS menu_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    vendor_id CHAR(1) NOT NULL,
    name VARCHAR(80) NOT NULL,
    price INT NOT NULL,
    image_url TEXT NOT NULL,
    available BOOLEAN NOT NULL DEFAULT true,
    FOREIGN KEY (vendor_id) REFERENCES vendors(id)
  );
  CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    vendor_id CHAR(1) NOT NULL,
    customer_id INT NULL,
    order_type ENUM('preorder','assisted','walkup') NOT NULL,
    token VARCHAR(20) NOT NULL,
    slot VARCHAR(10) NULL,
    status ENUM('received','preparing','ready','picked_up','cancelled') NOT NULL DEFAULT 'received',
    total INT NOT NULL,
    estimated_minutes INT NOT NULL DEFAULT 8,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    preparing_at DATETIME NULL,
    ready_at DATETIME NULL,
    picked_up_at DATETIME NULL,
    UNIQUE KEY vendor_token (vendor_id, token),
    FOREIGN KEY (vendor_id) REFERENCES vendors(id),
    FOREIGN KEY (customer_id) REFERENCES users(id)
  );
  CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    name VARCHAR(80) NOT NULL,
    price INT NOT NULL,
    quantity INT NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
  );
`)
const [orderColumns] = await db.query(
  `SELECT COLUMN_NAME FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA=? AND TABLE_NAME='orders'`,
  [process.env.DB_NAME]
)
const existingOrderColumns = new Set(orderColumns.map(column => column.COLUMN_NAME))
for (const [name, definition] of [
  ['estimated_minutes', 'INT NOT NULL DEFAULT 8'],
  ['created_at', 'DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP'],
  ['preparing_at', 'DATETIME NULL'],
  ['ready_at', 'DATETIME NULL'],
  ['picked_up_at', 'DATETIME NULL']
]) {
  if (!existingOrderColumns.has(name)) await db.query(`ALTER TABLE orders ADD COLUMN ${name} ${definition}`)
}

const food = [
  ['Chicken biryani', 180, '1589302168068-964664d93dc0'],
  ['Beef curry', 150, '1545247181-516773cae754'],
  ['Vegetable rice', 90, '1512621776951-a57141f2eefd'],
  ['Mango lassi', 50, '1570696516188-ade861b84a49'],
  ['Chicken kebab', 130, '1529042410759-befb1204b468'],
  ['Chicken burger', 140, '1568901346375-23c9450c58cd'],
  ['French fries', 70, '1573080496219-bb080dd4f877'],
  ['Grilled sandwich', 110, '1528735602780-2552fd46c7af'],
  ['Fresh lemonade', 40, '1513558161293-cdab4f5f8e71'],
  ['Creamy pasta', 125, '1473093295043-cdd812d0e601'],
  ['Rice & chicken', 160, '1604908176997-125f25cc6f3d'],
  ['Dal rice', 80, '1512058564366-18510be2db19'],
  ['Fish curry', 130, '1519708227418-c8fd9a32b7a2'],
  ['Egg paratha', 60, '1626200419199-391ae4be7a41'],
  ['Mango juice', 45, '1622597467836-f3285f2131b8'],
  ['Samosa', 25, '1601050690597-df0568f70950'],
  ['Vegetable noodles', 100, '1569718212165-3a8278d5f624'],
  ['Milk tea', 20, '1571934811356-5cc061b6821f'],
  ['Chocolate cake', 70, '1578985545062-69928b1d9587'],
  ['Fresh fruit bowl', 65, '1490474418585-ba9bad8fd0ea']
]

async function seed() {
  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    await connection.query('DELETE FROM order_items')
    await connection.query('DELETE FROM orders')
    await connection.query('DELETE FROM menu_items')
    await connection.query('DELETE FROM users')
    await connection.query('DELETE FROM vendors')
    await connection.query(
      'INSERT INTO vendors (id,name,capacity) VALUES ?',
      [[['A', 'Spice Corner', 5], ['B', 'Campus Grill', 5], ['C', 'Rice & Curry', 5], ['D', 'Snack Hub', 5]]]
    )

    const password = await bcrypt.hash('Demo@1234', 10)
    const accounts = [
      ...Array.from({ length: 30 }, (_, i) => [
        `student${String(i + 1).padStart(2, '0')}@demo.test`, `Student ${i + 1}`, 'student'
      ]),
      ...Array.from({ length: 4 }, (_, i) => [`staff${i + 1}@demo.test`, `Cafeteria Staff ${i + 1}`, 'staff']),
      ...Array.from({ length: 4 }, (_, i) => [`vendor${i + 1}@demo.test`, `Vendor Manager ${i + 1}`, 'vendor']),
      ['admin@demo.test', 'Cafeteria Administrator', 'admin']
    ]
    await connection.query('INSERT INTO users (email,password,name,role) VALUES ?', [
      accounts.map(([email, name, role]) => [email, password, name, role])
    ])
    const [users] = await connection.query('SELECT id,email FROM users WHERE role="student" ORDER BY id')
    const studentIds = new Map(users.map(user => [user.email, user.id]))

    await connection.query(
      'INSERT INTO menu_items (vendor_id,name,price,image_url,available) VALUES ?',
      [food.map(([name, price, photo], i) => [
        'ABCD'[Math.floor(i / 5)], name, price,
        `https://images.unsplash.com/photo-${photo}?auto=format&fit=crop&w=720&q=85`,
        ![1, 9, 16, 18].includes(i)
      ])]
    )
    const [menu] = await connection.query('SELECT id,vendor_id,name,price FROM menu_items ORDER BY id')
    const tokenCounters = { A: 0, B: 0, C: 0, D: 0 }
    const insertOrder = async ({ item, type, slot, status, customerId, createdAt, estimatedMinutes = 8 }) => {
      const tokenNumber = ++tokenCounters[item.vendor_id]
      const token = `${item.vendor_id}-${String(tokenNumber).padStart(3, '0')}`
      const [result] = await connection.query(
        `INSERT INTO orders
          (vendor_id,customer_id,order_type,token,slot,status,total,estimated_minutes,created_at)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        [item.vendor_id, customerId || null, type, token, slot, status, item.price, estimatedMinutes, createdAt]
      )
      const preparingAt = ['preparing', 'ready', 'picked_up'].includes(status) ? createdAt : null
      const readyAt = ['ready', 'picked_up'].includes(status) ? new Date(new Date(createdAt).getTime() + 4 * 60000) : null
      const pickedUpAt = status === 'picked_up' ? new Date(new Date(createdAt).getTime() + 7 * 60000) : null
      await connection.query(
        'UPDATE orders SET preparing_at=?,ready_at=?,picked_up_at=? WHERE id=?',
        [preparingAt, readyAt, pickedUpAt, result.insertId]
      )
      await connection.query(
        'INSERT INTO order_items (order_id,name,price,quantity) VALUES (?,?,?,?)',
        [result.insertId, item.name, item.price, 1 + (tokenNumber % 2)]
      )
    }

    const seededAt = Date.now()
    const preorderStatuses = [
      'received', 'received', 'received', 'received', 'received', 'received', 'received', 'received',
      'preparing', 'preparing', 'preparing', 'preparing', 'preparing', 'preparing',
      'ready', 'ready', 'ready', 'ready', 'ready', 'ready',
      'picked_up', 'picked_up', 'picked_up', 'picked_up', 'picked_up', 'picked_up', 'picked_up', 'picked_up',
      'cancelled', 'cancelled'
    ]
    for (let i = 0; i < 30; i++) {
      const item = menu[(i * 3) % menu.length]
      const minutesAgo = 3 + i * 2
      const slotIndex = i % 18
      const slot = `${String(12 + Math.floor(slotIndex / 6)).padStart(2, '0')}:${String((slotIndex % 6) * 10).padStart(2, '0')}`
      await insertOrder({
        item, type: 'preorder', slot, status: preorderStatuses[i],
        customerId: studentIds.get(`student${String(i + 1).padStart(2, '0')}@demo.test`),
        createdAt: new Date(seededAt - minutesAgo * 60000)
      })
    }
    for (let i = 0; i < 20; i++) {
      const item = menu[(i * 7 + 1) % menu.length]
      await insertOrder({
        item, type: 'assisted',
        slot: `${String(12 + Math.floor((i % 18) / 6)).padStart(2, '0')}:${String((i % 6) * 10).padStart(2, '0')}`,
        status: ['received', 'preparing', 'ready', 'picked_up'][i % 4],
        createdAt: new Date(seededAt - (5 + i * 3) * 60000)
      })
    }
    for (let i = 0; i < 20; i++) {
      const item = menu[(i * 9 + 3) % menu.length]
      await insertOrder({
        item, type: 'walkup', slot: null,
        status: ['received', 'preparing', 'ready', 'picked_up'][i % 4],
        createdAt: new Date(seededAt - (4 + i * 4) * 60000)
      })
    }
    await connection.commit()
    console.log('Demo data ready: 20 foods, 30 student accounts, 9 staff/vendor/admin accounts, 30 pre-orders, 20 assisted orders, and 20 walk-ups.')
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}

if (process.argv.includes('--seed')) {
  await seed()
  await db.end()
  process.exit(0)
}

const [[{ menuCount }]] = await db.query('SELECT COUNT(*) AS menuCount FROM menu_items')
const [[{ userCount }]] = await db.query('SELECT COUNT(*) AS userCount FROM users')
if (!menuCount || !userCount) {
  console.log('Database is empty - seeding demo data automatically...')
  await seed()
}

const app = express()
const sessions = new Map()
const nextStatus = { received: 'preparing', preparing: 'ready', ready: 'picked_up' }
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean)

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
    callback(new Error('Origin not allowed by CORS'))
  }
}))
app.use(express.json({ limit: '32kb' }))

app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1')
    res.json({ ok: true, db: 'connected', timestamp: new Date().toISOString() })
  } catch (error) {
    res.status(503).json({ ok: false, db: 'disconnected', error: 'Database connection unavailable.' })
  }
})

function auth(req, res, next) {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '')
  const user = token && sessions.get(token)
  if (!user) return res.status(401).json({ error: 'Please sign in again.' })
  req.user = user
  next()
}

function allow(...roles) {
  return (req, res, next) => roles.includes(req.user.role)
    ? next()
    : res.status(403).json({ error: 'You do not have permission to do that.' })
}

app.post('/api/login', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase()
    const password = String(req.body?.password || '')
    if (!email || !password) return res.status(400).json({ error: 'Enter your email and password.' })
    const [rows] = await db.query('SELECT id,email,password,name,role FROM users WHERE email=?', [email])
    if (!rows[0] || !await bcrypt.compare(password, rows[0].password)) {
      return res.status(401).json({ error: 'Email or password is incorrect.' })
    }
    const user = { id: rows[0].id, email: rows[0].email, name: rows[0].name, role: rows[0].role }
    const token = crypto.randomUUID()
    sessions.set(token, user)
    res.json({ token, user })
  } catch (error) {
    next(error)
  }
})

app.post('/api/logout', auth, (req, res) => {
  sessions.delete(req.get('authorization').replace(/^Bearer\s+/i, ''))
  res.sendStatus(204)
})

app.get('/api/data', auth, async (req, res, next) => {
  try {
    const [vendors, menu, allOrders, items] = await Promise.all([
      db.query('SELECT id,name,capacity FROM vendors ORDER BY id'),
      db.query('SELECT id,vendor_id,name,price,image_url,available FROM menu_items ORDER BY id'),
      db.query('SELECT id,vendor_id,customer_id,order_type,token,slot,status,total,estimated_minutes,created_at,ready_at FROM orders WHERE created_at>=NOW() - INTERVAL 1 DAY ORDER BY created_at DESC'),
      db.query('SELECT order_id,name,price,quantity FROM order_items')
    ])
    const orders = req.user.role === 'student'
      ? allOrders[0].filter(order => order.customer_id === req.user.id)
      : allOrders[0]
    const orderIds = new Set(orders.map(order => order.id))
    res.json({
      vendors: vendors[0],
      menu: menu[0],
      orders,
      items: items[0].filter(item => orderIds.has(item.order_id))
    })
  } catch (error) {
    next(error)
  }
})

app.get('/api/display', async (req, res, next) => {
  try {
    const [orders] = await db.query(
      `SELECT v.name AS vendor, o.token, o.status
       FROM orders o JOIN vendors v ON v.id=o.vendor_id
       WHERE o.created_at>=NOW() - INTERVAL 1 DAY AND o.status IN ('preparing','ready')
       ORDER BY v.id,o.status,o.token`
    )
    res.json(orders)
  } catch (error) {
    next(error)
  }
})

app.post('/api/orders', auth, async (req, res, next) => {
  const { vendor, slot, items, type = 'preorder' } = req.body || {}
  if (!['A', 'B', 'C', 'D'].includes(vendor)) return res.status(400).json({ error: 'Choose a valid cafeteria.' })
  if (!['preorder', 'assisted', 'walkup'].includes(type)) return res.status(400).json({ error: 'Choose a valid order type.' })
  if (req.user.role === 'student' && type !== 'preorder') return res.status(403).json({ error: 'Students can only place pre-orders.' })
  if (['staff', 'vendor'].includes(req.user.role) && type === 'preorder') return res.status(403).json({ error: 'Use the assisted desk for staff orders.' })
  if (!['student', 'staff', 'vendor', 'admin'].includes(req.user.role)) return res.status(403).json({ error: 'You cannot place orders.' })
  if (type !== 'walkup' && !/^(12|13|14):([0-5]0)$/.test(slot || '')) return res.status(400).json({ error: 'Choose a valid 10-minute pickup slot.' })
  if (type === 'walkup' && slot != null) return res.status(400).json({ error: 'Walk-up orders do not use a pickup slot.' })
  if (!Array.isArray(items) || items.length < 1 || items.length > 20 ||
      items.some(item => !Number.isInteger(Number(item.id)) || !Number.isInteger(Number(item.qty)) || Number(item.qty) < 1 || Number(item.qty) > 20)) {
    return res.status(400).json({ error: 'Add valid items to your order.' })
  }

  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    const [vendorRows] = await connection.query('SELECT id,capacity FROM vendors WHERE id=? FOR UPDATE', [vendor])
    if (!vendorRows[0]) {
      await connection.rollback()
      return res.status(404).json({ error: 'Cafeteria not found.' })
    }
    if (type !== 'walkup') {
      const [booked] = await connection.query(
        "SELECT COUNT(*) AS count FROM orders WHERE vendor_id=? AND slot=? AND status<>'cancelled'",
        [vendor, slot]
      )
      if (booked[0].count >= vendorRows[0].capacity) {
        await connection.rollback()
        return res.status(400).json({ error: 'That pickup slot is full. Please choose another one.' })
      }
    }

    const itemCounts = new Map()
    for (const item of items) itemCounts.set(Number(item.id), (itemCounts.get(Number(item.id)) || 0) + Number(item.qty))
    const ids = [...itemCounts.keys()]
    const [menu] = await connection.query(
      `SELECT id,name,price FROM menu_items WHERE vendor_id=? AND available=1 AND id IN (${ids.map(() => '?').join(',')})`,
      [vendor, ...ids]
    )
    if (menu.length !== ids.length) {
      await connection.rollback()
      return res.status(400).json({ error: 'One or more items are sold out or unavailable.' })
    }
    const total = menu.reduce((sum, item) => sum + item.price * itemCounts.get(item.id), 0)
    const [queue] = await connection.query(
      "SELECT COUNT(*) AS count FROM orders WHERE vendor_id=? AND slot=? AND status IN ('received','preparing')",
      [vendor, slot]
    )
    const estimatedMinutes = Math.max(4, (queue[0].count + 1) * 3 + 2)
    const [tokenRows] = await connection.query('SELECT COUNT(*) AS count FROM orders WHERE vendor_id=? FOR UPDATE', [vendor])
    const token = `${vendor}-${String(Number(tokenRows[0].count) + 1).padStart(3, '0')}`
    const [created] = await connection.query(
      `INSERT INTO orders
        (vendor_id,customer_id,order_type,token,slot,status,total,estimated_minutes)
       VALUES (?,?,?,?,?,'received',?,?)`,
      [vendor, type === 'preorder' ? req.user.id : null, type, token, slot, total, estimatedMinutes]
    )
    for (const item of menu) {
      await connection.query(
        'INSERT INTO order_items (order_id,name,price,quantity) VALUES (?,?,?,?)',
        [created.insertId, item.name, item.price, itemCounts.get(item.id)]
      )
    }
    await connection.commit()
    res.status(201).json({ token, estimatedMinutes })
  } catch (error) {
    await connection.rollback()
    next(error)
  } finally {
    connection.release()
  }
})

app.patch('/api/orders/:id', auth, allow('staff', 'vendor', 'admin'), async (req, res, next) => {
  try {
    const orderId = Number(req.params.id)
    const [rows] = await db.query('SELECT id,status FROM orders WHERE id=?', [orderId])
    const order = rows[0]
    if (!order) return res.status(404).json({ error: 'Order not found.' })
    const requested = req.body?.status
    if (nextStatus[order.status] !== requested) return res.status(400).json({ error: 'That order cannot move to this status.' })
    const timestampColumn = { preparing: 'preparing_at', ready: 'ready_at', picked_up: 'picked_up_at' }[requested]
    await db.query(`UPDATE orders SET status=?,${timestampColumn}=NOW() WHERE id=?`, [requested, orderId])
    res.sendStatus(204)
  } catch (error) {
    next(error)
  }
})

app.post('/api/orders/:id/cancel', auth, allow('student'), async (req, res, next) => {
  try {
    const [result] = await db.query(
      "UPDATE orders SET status='cancelled' WHERE id=? AND customer_id=? AND status='received'",
      [Number(req.params.id), req.user.id]
    )
    if (!result.affectedRows) return res.status(400).json({ error: 'Only your newly received orders can be cancelled.' })
    res.sendStatus(204)
  } catch (error) {
    next(error)
  }
})

app.patch('/api/menu/:id', auth, allow('staff', 'vendor', 'admin'), async (req, res, next) => {
  try {
    if (typeof req.body?.available !== 'boolean') return res.status(400).json({ error: 'Choose whether the item is available.' })
    const [result] = await db.query('UPDATE menu_items SET available=? WHERE id=?', [req.body.available, Number(req.params.id)])
    if (!result.affectedRows) return res.status(404).json({ error: 'Menu item not found.' })
    res.sendStatus(204)
  } catch (error) {
    next(error)
  }
})

app.patch('/api/vendors/:id/capacity', auth, allow('vendor', 'admin'), async (req, res, next) => {
  try {
    const capacity = Number(req.body?.capacity)
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 30) return res.status(400).json({ error: 'Capacity must be between 1 and 30.' })
    const [result] = await db.query('UPDATE vendors SET capacity=? WHERE id=?', [capacity, req.params.id])
    if (!result.affectedRows) return res.status(404).json({ error: 'Cafeteria not found.' })
    res.sendStatus(204)
  } catch (error) {
    next(error)
  }
})

app.use((error, req, res, next) => {
  console.error(error)
  if (res.headersSent) return next(error)
  res.status(500).json({ error: 'Something went wrong. Please try again.' })
})

const host = process.env.API_HOST || '127.0.0.1'
const port = Number(process.env.API_PORT) || 3001
app.listen(port, host, () => console.log(`Cafeteria API ready at http://${host}:${port}`))
