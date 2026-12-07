import {useEffect, useState} from 'react'
import {useTranslation} from 'react-i18next'
import {Navigate, useLocation, useNavigate} from 'react-router'
import {createPersonalExpense, listPersonalTags} from '@/api/personal'
import {AiImportLayout} from '@/components/AiImportLayout'
import type {AiImportState, DraftExpense} from '@/lib/aiImport'
import {inputValueToInstant} from '@/lib/instants'
import {AiImportPage} from '@/pages/AiImportPage'

export function PersonalAiImportPage() {
  const {t} = useTranslation()
  const navigate = useNavigate()
  const {state, key} = useLocation() as {state: Partial<AiImportState> | null; key: string}
  const [tags, setTags] = useState<string[]>([])

  useEffect(() => {
    listPersonalTags().then(setTags, () => setTags([]))
  }, [])

  // The results live only in the navigation state, handed over by the import's notification
  if (!state?.files) return <Navigate to="/personal" replace />

  const defaultCurrency = state.currency ?? 'PLN'
  // Personal expenses keep their own currency, so every recognized one is allowed
  const recognizedCurrencies = state.files.flatMap((file) =>
    file.status === 'recognized' ? file.expenses.flatMap((expense) => expense.currency?.code ?? []) : [],
  )
  const allowedCurrencies = [...new Set([defaultCurrency, ...recognizedCurrencies])]

  const addExpense = async (draft: DraftExpense) => {
    await createPersonalExpense({
      title: draft.title.trim(),
      date: inputValueToInstant(draft.date),
      amount: draft.amount ?? 0,
      currency: draft.currency.code,
      tag: draft.tag.trim() || undefined,
    })
  }

  return (
    <AiImportLayout
      backTo="/personal"
      backLabel={t('aiImport.backToPersonal')}
      subtitle={t('aiImport.subtitlePersonal')}
    >
      {/* Keyed by the navigation, so opening another import's results starts its review afresh */}
      <AiImportPage
        key={key}
        defaultCurrency={defaultCurrency}
        allowedCurrencies={allowedCurrencies}
        files={state.files}
        tags={() => tags.map((name) => ({name, color: null}))}
        onConfirm={addExpense}
        onDone={() => void navigate('/personal')}
      />
    </AiImportLayout>
  )
}
