import { createContext } from 'react'
import type { ClientAccountWindow } from '../../lib/account/client-account'

export const ClientAccountWindowContext = createContext<ClientAccountWindow | null>(null)
