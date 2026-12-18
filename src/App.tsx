import { useEffect, useState } from 'react'
import { getChemical, isLithiumSalt } from './data/chemicals'
import { Layout } from './components/Layout'
import type { LiveCalc } from './lib/assistant'
import { defaultForm, type FormState } from './lib/form'
import type { HistoryEntry } from './lib/history'
import { useRoute } from './lib/router'
import { useLocalStorage } from './lib/storage'
import { Assistant, welcomeMessage, type ChatMessage } from './modules/Assistant'
import { Calculator } from './modules/Calculator'
import { ChemicalLibrary } from './modules/ChemicalLibrary'

export default function App() {
  const route = useRoute()

  // State that must survive switching between modules lives here.
  const [history, setHistory] = useLocalStorage<HistoryEntry[]>('elysium.history.v1', [])
  const [form, setForm] = useState<FormState>(() => defaultForm('lipf6'))
  const [live, setLive] = useState<LiveCalc | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>(() => [welcomeMessage()])

  // Deep link from a chemical page: #/calculator?salt=lifsi
  useEffect(() => {
    if (route.module !== 'calculator') return
    const saltId = route.params.get('salt')
    const salt = saltId ? getChemical(saltId) : undefined
    if (salt && isLithiumSalt(salt.id)) {
      setForm((f) => ({
        ...f,
        saltId: salt.id,
        molecularWeight: String(salt.molecularWeight),
        purity: String(salt.purity.valuePct),
      }))
      window.history.replaceState(null, '', '#/calculator')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.raw])

  return (
    <Layout active={route.module} compact={route.module === 'assistant'}>
      {route.module === 'library' && <ChemicalLibrary selectedId={route.id} />}
      {route.module === 'calculator' && (
        <Calculator
          form={form}
          setForm={setForm}
          history={history}
          setHistory={setHistory}
          onLiveChange={setLive}
        />
      )}
      {route.module === 'assistant' && (
        <Assistant messages={messages} setMessages={setMessages} ctx={{ live, history }} />
      )}
    </Layout>
  )
}
