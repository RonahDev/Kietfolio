import { beforeEach, describe, expect, it, vi } from 'vitest'
import crypto from 'crypto'

const { query, connect } = vi.hoisted(() => ({ query: vi.fn(), connect: vi.fn() }))

vi.mock('../db/pool', () => ({ pool: { query, connect } }))

import { pool } from '../db/pool'
import { config } from '../config/env'
import { VnpayService } from '../services/vnpay.service'

describe('VNPay callback state integrity', () => {
  beforeEach(() => vi.clearAllMocks())

  it('does not touch payment storage when the callback signature is invalid', async () => {
    const result = await VnpayService.verifyReturn({
      vnp_TxnRef: 'known-order',
      vnp_Amount: '9900000',
      vnp_ResponseCode: '00',
      vnp_SecureHash: 'invalid-signature',
    })

    expect(result.isValid).toBe(false)
    expect(result.isSuccess).toBe(false)
    expect(pool.query).not.toHaveBeenCalled()
  })

  it('commits payment and VIP entitlement atomically and makes callback replay idempotent', async () => {
    let paymentStatus = 'pending'
    const dbQuery = vi.fn(async (sql: string, params?: unknown[]) => {
      if (sql.includes('FROM payments')) {
        return { rows: [{ user_uid: 'user-1', order_type: 'vip_monthly', amount: '99000', status: paymentStatus }] }
      }
      if (sql.includes('UPDATE payments')) {
        paymentStatus = String(params?.[0])
        return { rows: [], rowCount: 1 }
      }
      if (sql.includes('FROM users')) {
        return { rows: [{ id: 'user-1', email: 'user@example.test', display_name: 'Test', role: 'user', status: 'active', provider: 'password', vip_expires_at: null }] }
      }
      if (sql.includes('UPDATE users')) {
        return { rows: [{ id: 'user-1', email: 'user@example.test', display_name: 'Test', role: 'vip', status: 'active', provider: 'password', vip_expires_at: new Date(Date.now() + 30 * 86400000) }] }
      }
      return { rows: [], rowCount: 1 }
    })
    connect.mockResolvedValue({ query: dbQuery, release: vi.fn() })

    const callback: Record<string, string> = {
      vnp_Amount: '9900000',
      vnp_ResponseCode: '00',
      vnp_TxnRef: 'vip-order',
      vnp_TransactionNo: 'transaction-1',
    }
    const signData = Object.keys(callback).sort()
      .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(callback[key]).replace(/%20/g, '+')}`)
      .join('&')
    callback.vnp_SecureHash = crypto.createHmac('sha512', config.vnpay.hashSecret).update(signData).digest('hex')

    const first = await VnpayService.verifyReturn(callback)
    const replay = await VnpayService.verifyReturn(callback)

    expect(first.isSuccess).toBe(true)
    expect(first.isVipUpgrade).toBe(true)
    expect(replay.isSuccess).toBe(true)
    expect(replay.isVipUpgrade).toBe(false)
    expect(dbQuery.mock.calls.filter(([sql]) => String(sql).includes('UPDATE users'))).toHaveLength(1)
    expect(dbQuery.mock.calls.filter(([sql]) => sql === 'COMMIT')).toHaveLength(2)
    expect(dbQuery.mock.calls.filter(([sql]) => sql === 'ROLLBACK')).toHaveLength(0)
  })
})
