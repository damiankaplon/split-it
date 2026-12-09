import {LogoMark, Wordmark} from 'frontend'

export const Sizes = () => (
  <div className="flex items-center gap-4">
    <LogoMark />
    <LogoMark size="lg" />
  </div>
)
export const Lockup = () => (
  <div className="flex items-center gap-2">
    <LogoMark />
    <Wordmark />
  </div>
)
