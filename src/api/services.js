import { supabase } from '../lib/supabase'
import { call } from '../lib/errors'
import { clean, num } from './utils'

const FIELDS = 'id, name, description, category, unit, base_price, is_active, created_at'

const fromRow = (row) => ({ ...row, base_price: num(row.base_price) })

export const listServices = async () =>
  (await call(supabase.from('services').select(FIELDS).order('name'))).map(fromRow)

const toRow = (values) => ({
  name: clean(values.name),
  description: clean(values.description),
  category: clean(values.category),
  unit: clean(values.unit) ?? 'Proyecto',
  base_price: num(values.base_price),
  is_active: values.is_active !== false,
})

export const createService = async (values) =>
  fromRow(await call(supabase.from('services').insert(toRow(values)).select(FIELDS).single()))

export const updateService = async (id, values) =>
  fromRow(await call(supabase.from('services').update(toRow(values)).eq('id', id).select(FIELDS).single()))

export const deleteService = (id) => call(supabase.from('services').delete().eq('id', id))
