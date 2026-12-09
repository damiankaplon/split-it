import {TagBadge} from 'frontend'

export const Colors = () => (
  <div className="flex flex-wrap gap-2">
    <TagBadge name="Food" color="#f97316" />
    <TagBadge name="Transport" color="#2457ff" />
    <TagBadge name="Lodging" color="#8b5cf6" />
    <TagBadge name="Groceries" color="#16a34a" />
    <TagBadge name="Fun" color="#ec4899" />
  </div>
)
export const Neutral = () => <TagBadge name="Uncategorised" />
export const Truncated = () => (
  <div className="flex w-40">
    <TagBadge name="Souvenirs and presents for the whole family" color="#0ea5e9" />
  </div>
)
