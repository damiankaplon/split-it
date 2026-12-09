import {Avatar, AvatarBadge, AvatarFallback, AvatarGroup, AvatarGroupCount} from 'frontend'

export const Sizes = () => (
  <div className="flex items-center gap-3">
    <Avatar size="sm">
      <AvatarFallback>AK</AvatarFallback>
    </Avatar>
    <Avatar>
      <AvatarFallback>MN</AvatarFallback>
    </Avatar>
    <Avatar size="lg">
      <AvatarFallback>JW</AvatarFallback>
    </Avatar>
  </div>
)
export const Members = () => (
  <AvatarGroup>
    {['AK', 'MN', 'JW'].map((i) => (
      <Avatar key={i} size="lg">
        <AvatarFallback>{i}</AvatarFallback>
      </Avatar>
    ))}
    <AvatarGroupCount className="size-10">+2</AvatarGroupCount>
  </AvatarGroup>
)
export const WithBadge = () => (
  <Avatar size="lg" className="overflow-visible">
    <AvatarFallback>AK</AvatarFallback>
    <AvatarBadge />
  </Avatar>
)
