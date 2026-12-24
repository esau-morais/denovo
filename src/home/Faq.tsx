import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '@ui-sdk/react/accordion'
import { cn } from 'cn'
import { ChevronDownIcon } from 'lucide-react'
import { useText } from '../i18n/index.ts'

export function Faq() {
  const { t } = useText()
  return (
    <section aria-labelledby="faq" className="border-t border-(--hair) pt-10">
      <h2 id="faq" className="soft text-base">
        {t.faqH}
      </h2>
      <Accordion
        collapsible={false}
        hiddenUntilFound
        defaultValue={['0']}
        className="mt-4 md:grid md:grid-cols-2 md:gap-x-14"
      >
        {t.faq.map(([q, a], i) => (
          <AccordionItem key={i} value={String(i)} className="md:contents">
            <AccordionHeader className={cn('md:col-start-1', i > 0 && 'border-t border-(--hair)')}>
              <AccordionTrigger className="group flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 py-3 text-left text-lg leading-snug font-semibold transition-colors duration-120 focus-visible:-outline-offset-3 data-closed:text-(--soft) data-closed:hover:text-(--fg)">
                {q}
                <ChevronDownIcon
                  aria-hidden
                  strokeWidth={3}
                  className="size-4 shrink-0 md:-rotate-90 max-md:group-data-open:rotate-180 md:group-data-closed:invisible"
                />
              </AccordionTrigger>
            </AccordionHeader>
            <AccordionPanel className="md:col-start-2 md:row-span-5 md:row-start-1">
              <p className="rise max-w-[40ch] text-pretty max-md:pb-6 max-md:text-base max-md:leading-relaxed md:pt-3 md:text-3xl md:leading-[1.45]">
                {a}
              </p>
            </AccordionPanel>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  )
}
