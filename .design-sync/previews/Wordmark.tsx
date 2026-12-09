import {Wordmark} from 'frontend'

export const Default = () => <Wordmark />
export const Large = () => <Wordmark className="text-4xl" />
export const OnHero = () => (
  <div className="hero-panel rounded-xl p-6">
    <Wordmark className="text-2xl text-hero-foreground [&>span]:text-volt" />
  </div>
)
