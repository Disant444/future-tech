import { supabase } from '../lib/supabase'
import { call } from '../lib/errors'
import { clean, num } from './utils'

const FIELDS =
  'company_name, tax_id, email, phone, address, website, currency, tax_rate, payment_terms_days, quote_validity_days'

const fromRow = (row) => ({ ...row, tax_rate: num(row.tax_rate) })

export const getSettings = async () =>
  fromRow(await call(supabase.from('company_settings').select(FIELDS).eq('id', 1).single()))

export const updateSettings = async (values) =>
  fromRow(
    await call(
      supabase
        .from('company_settings')
        .update({
          company_name: clean(values.company_name),
          tax_id: clean(values.tax_id),
          email: clean(values.email)?.toLowerCase() ?? null,
          phone: clean(values.phone),
          address: clean(values.address),
          website: clean(values.website),
          currency: clean(values.currency)?.toUpperCase(),
          tax_rate: num(values.tax_rate),
          payment_terms_days: Math.round(num(values.payment_terms_days)),
          quote_validity_days: Math.round(num(values.quote_validity_days)),
        })
        .eq('id', 1)
        .select(FIELDS)
        .single(),
    ),
  )

export const updateProfileName = (id, fullName) =>
  call(supabase.from('profiles').update({ full_name: clean(fullName) }).eq('id', id).select('id, full_name').single())

export async function changePassword(password) {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw error
}
