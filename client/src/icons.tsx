import React, { forwardRef } from 'react'
import SvgIcon, { SvgIconProps } from '@mui/material/SvgIcon'
import type { Icon, IconWeight } from '@phosphor-icons/react/dist/lib/types'
import { ArmchairIcon as Armchair } from '@phosphor-icons/react/dist/csr/Armchair'
import { ArrowBendUpLeftIcon as ArrowBendUpLeft } from '@phosphor-icons/react/dist/csr/ArrowBendUpLeft'
import { ArrowClockwiseIcon as ArrowClockwise } from '@phosphor-icons/react/dist/csr/ArrowClockwise'
import { ArrowDownIcon as ArrowDown } from '@phosphor-icons/react/dist/csr/ArrowDown'
import { ArrowElbowDownLeftIcon as ArrowElbowDownLeft } from '@phosphor-icons/react/dist/csr/ArrowElbowDownLeft'
import { ArrowFatUpIcon as ArrowFatUp } from '@phosphor-icons/react/dist/csr/ArrowFatUp'
import { ArrowLeftIcon as ArrowLeft } from '@phosphor-icons/react/dist/csr/ArrowLeft'
import { ArrowRightIcon as ArrowRight } from '@phosphor-icons/react/dist/csr/ArrowRight'
import { ArrowUUpLeftIcon as ArrowUUpLeft } from '@phosphor-icons/react/dist/csr/ArrowUUpLeft'
import { ArrowUUpRightIcon as ArrowUUpRight } from '@phosphor-icons/react/dist/csr/ArrowUUpRight'
import { ArrowsLeftRightIcon as ArrowsLeftRight } from '@phosphor-icons/react/dist/csr/ArrowsLeftRight'
import { AtIcon as At } from '@phosphor-icons/react/dist/csr/At'
import { BellIcon as Bell } from '@phosphor-icons/react/dist/csr/Bell'
import { BinocularsIcon as Binoculars } from '@phosphor-icons/react/dist/csr/Binoculars'
import { BriefcaseIcon as Briefcase } from '@phosphor-icons/react/dist/csr/Briefcase'
import { BuildingOfficeIcon as BuildingOffice } from '@phosphor-icons/react/dist/csr/BuildingOffice'
import { CalendarDotsIcon as CalendarDots } from '@phosphor-icons/react/dist/csr/CalendarDots'
import { CaretDownIcon as CaretDown } from '@phosphor-icons/react/dist/csr/CaretDown'
import { CaretLeftIcon as CaretLeft } from '@phosphor-icons/react/dist/csr/CaretLeft'
import { CaretRightIcon as CaretRight } from '@phosphor-icons/react/dist/csr/CaretRight'
import { CaretUpIcon as CaretUp } from '@phosphor-icons/react/dist/csr/CaretUp'
import { ChalkboardSimpleIcon as ChalkboardSimple } from '@phosphor-icons/react/dist/csr/ChalkboardSimple'
import { ChatCircleDotsIcon as ChatCircleDots } from '@phosphor-icons/react/dist/csr/ChatCircleDots'
import { ChatsCircleIcon as ChatsCircle } from '@phosphor-icons/react/dist/csr/ChatsCircle'
import { CheckIcon as Check } from '@phosphor-icons/react/dist/csr/Check'
import { CodeIcon as Code } from '@phosphor-icons/react/dist/csr/Code'
import { CodeBlockIcon as CodeBlock } from '@phosphor-icons/react/dist/csr/CodeBlock'
import { CoffeeIcon as Coffee } from '@phosphor-icons/react/dist/csr/Coffee'
import { CopyIcon as Copy } from '@phosphor-icons/react/dist/csr/Copy'
import { CornersOutIcon as CornersOut } from '@phosphor-icons/react/dist/csr/CornersOut'
import { DeskIcon as Desk } from '@phosphor-icons/react/dist/csr/Desk'
import { DoorOpenIcon as DoorOpen } from '@phosphor-icons/react/dist/csr/DoorOpen'
import { DotsThreeIcon as DotsThree } from '@phosphor-icons/react/dist/csr/DotsThree'
import { DresserIcon as Dresser } from '@phosphor-icons/react/dist/csr/Dresser'
import { EraserIcon as Eraser } from '@phosphor-icons/react/dist/csr/Eraser'
import { EyeIcon as Eye } from '@phosphor-icons/react/dist/csr/Eye'
import { EyeSlashIcon as EyeSlash } from '@phosphor-icons/react/dist/csr/EyeSlash'
import { GameControllerIcon as GameController } from '@phosphor-icons/react/dist/csr/GameController'
import { HammerIcon as Hammer } from '@phosphor-icons/react/dist/csr/Hammer'
import { HashIcon as Hash } from '@phosphor-icons/react/dist/csr/Hash'
import { HouseIcon as House } from '@phosphor-icons/react/dist/csr/House'
import { ImageIcon as Image } from '@phosphor-icons/react/dist/csr/Image'
import { InfoIcon as Info } from '@phosphor-icons/react/dist/csr/Info'
import { JoystickIcon as Joystick } from '@phosphor-icons/react/dist/csr/Joystick'
import { LinkIcon as Link } from '@phosphor-icons/react/dist/csr/Link'
import { ListBulletsIcon as ListBullets } from '@phosphor-icons/react/dist/csr/ListBullets'
import { ListNumbersIcon as ListNumbers } from '@phosphor-icons/react/dist/csr/ListNumbers'
import { LockSimpleIcon as LockSimple } from '@phosphor-icons/react/dist/csr/LockSimple'
import { MagnifyingGlassIcon as MagnifyingGlass } from '@phosphor-icons/react/dist/csr/MagnifyingGlass'
import { MicrophoneIcon as Microphone } from '@phosphor-icons/react/dist/csr/Microphone'
import { MicrophoneSlashIcon as MicrophoneSlash } from '@phosphor-icons/react/dist/csr/MicrophoneSlash'
import { MinusIcon as Minus } from '@phosphor-icons/react/dist/csr/Minus'
import { MinusCircleIcon as MinusCircle } from '@phosphor-icons/react/dist/csr/MinusCircle'
import { MonitorArrowUpIcon as MonitorArrowUp } from '@phosphor-icons/react/dist/csr/MonitorArrowUp'
import { MoonIcon as Moon } from '@phosphor-icons/react/dist/csr/Moon'
import { PaperPlaneRightIcon as PaperPlaneRight } from '@phosphor-icons/react/dist/csr/PaperPlaneRight'
import { PaperPlaneTiltIcon as PaperPlaneTilt } from '@phosphor-icons/react/dist/csr/PaperPlaneTilt'
import { PencilSimpleIcon as PencilSimple } from '@phosphor-icons/react/dist/csr/PencilSimple'
import { PhoneIcon as Phone } from '@phosphor-icons/react/dist/csr/Phone'
import { PhoneDisconnectIcon as PhoneDisconnect } from '@phosphor-icons/react/dist/csr/PhoneDisconnect'
import { PicnicTableIcon as PicnicTable } from '@phosphor-icons/react/dist/csr/PicnicTable'
import { PlusIcon as Plus } from '@phosphor-icons/react/dist/csr/Plus'
import { PlusCircleIcon as PlusCircle } from '@phosphor-icons/react/dist/csr/PlusCircle'
import { PottedPlantIcon as PottedPlant } from '@phosphor-icons/react/dist/csr/PottedPlant'
import { PushPinIcon as PushPin } from '@phosphor-icons/react/dist/csr/PushPin'
import { QuestionIcon as Question } from '@phosphor-icons/react/dist/csr/Question'
import { QuotesIcon as Quotes } from '@phosphor-icons/react/dist/csr/Quotes'
import { RugIcon as Rug } from '@phosphor-icons/react/dist/csr/Rug'
import { SidebarSimpleIcon as SidebarSimple } from '@phosphor-icons/react/dist/csr/SidebarSimple'
import { SignOutIcon as SignOut } from '@phosphor-icons/react/dist/csr/SignOut'
import { SmileyIcon as Smiley } from '@phosphor-icons/react/dist/csr/Smiley'
import { SmileyStickerIcon as SmileySticker } from '@phosphor-icons/react/dist/csr/SmileySticker'
import { SquaresFourIcon as SquaresFour } from '@phosphor-icons/react/dist/csr/SquaresFour'
import { StopCircleIcon as StopCircle } from '@phosphor-icons/react/dist/csr/StopCircle'
import { SunIcon as Sun } from '@phosphor-icons/react/dist/csr/Sun'
import { TextAaIcon as TextAa } from '@phosphor-icons/react/dist/csr/TextAa'
import { TextBIcon as TextB } from '@phosphor-icons/react/dist/csr/TextB'
import { TextItalicIcon as TextItalic } from '@phosphor-icons/react/dist/csr/TextItalic'
import { TextStrikethroughIcon as TextStrikethrough } from '@phosphor-icons/react/dist/csr/TextStrikethrough'
import { TrashIcon as Trash } from '@phosphor-icons/react/dist/csr/Trash'
import { TreeIcon as Tree } from '@phosphor-icons/react/dist/csr/Tree'
import { UserMinusIcon as UserMinus } from '@phosphor-icons/react/dist/csr/UserMinus'
import { UserPlusIcon as UserPlus } from '@phosphor-icons/react/dist/csr/UserPlus'
import { UsersIcon as Users } from '@phosphor-icons/react/dist/csr/Users'
import { UsersThreeIcon as UsersThree } from '@phosphor-icons/react/dist/csr/UsersThree'
import { VideoCameraIcon as VideoCamera } from '@phosphor-icons/react/dist/csr/VideoCamera'
import { VideoCameraSlashIcon as VideoCameraSlash } from '@phosphor-icons/react/dist/csr/VideoCameraSlash'
import { XIcon as X } from '@phosphor-icons/react/dist/csr/X'

// Every icon in the app, from Phosphor (phosphoricons.com). Each is imported from its own file, so the
// dev server does not load the whole set.
type Props = SvgIconProps & { weight?: IconWeight }

// Sized and coloured like any Material UI icon: `fontSize`, `sx` or the text around it.
const icon = (glyph: Icon) =>
  forwardRef<SVGSVGElement, Props>((props, ref) => <SvgIcon ref={ref} component={glyph} inheritViewBox {...props} />)

export const AddIcon = icon(Plus)
export const BackIcon = icon(ArrowLeft)
export const BellIcon = icon(Bell)
export const BoldIcon = icon(TextB)
export const BuildIcon = icon(Hammer)
export const BulletsIcon = icon(ListBullets)
export const CalendarIcon = icon(CalendarDots)
export const CallIcon = icon(Phone)
export const CameraIcon = icon(VideoCamera)
export const CameraOffIcon = icon(VideoCameraSlash)
export const ChannelIcon = icon(Hash)
export const CheckIcon = icon(Check)
export const ClaimDeskIcon = icon(PlusCircle)
export const CloseIcon = icon(X)
export const ClosePanelIcon = icon(SidebarSimple)
export const CodeBlockIcon = icon(CodeBlock)
export const CodeIcon = icon(Code)
export const CoffeeIcon = icon(Coffee)
export const CopyIcon = icon(Copy)
export const DeleteIcon = icon(Trash)
export const DeskIcon = icon(Desk)
export const DoorIcon = icon(DoorOpen)
export const DownIcon = icon(CaretDown)
export const EditIcon = icon(PencilSimple)
export const EndCallIcon = icon(PhoneDisconnect)
export const EnterKeyIcon = icon(ArrowElbowDownLeft)
export const EraserIcon = icon(Eraser)
export const FindPeopleIcon = icon(Binoculars)
export const FitIcon = icon(CornersOut)
export const FormatIcon = icon(TextAa)
export const ForwardIcon = icon(ArrowRight)
export const GameIcon = icon(GameController)
export const GiveUpIcon = icon(MinusCircle)
export const HelpIcon = icon(Question)
export const HideIcon = icon(EyeSlash)
export const HomeIcon = icon(House)
export const InfoIcon = icon(Info)
export const ItalicIcon = icon(TextItalic)
export const JobIcon = icon(Briefcase)
export const JoystickIcon = icon(Joystick)
export const LeftIcon = icon(CaretLeft)
export const LinkIcon = icon(Link)
export const LockIcon = icon(LockSimple)
export const MentionIcon = icon(At)
export const MessagesIcon = icon(ChatsCircle)
export const MicIcon = icon(Microphone)
export const MicOffIcon = icon(MicrophoneSlash)
export const MinusIcon = icon(Minus)
export const MoonIcon = icon(Moon)
export const MoreIcon = icon(DotsThree)
export const NumbersIcon = icon(ListNumbers)
export const OfficeChatIcon = icon(ChatCircleDots)
export const OfficeIcon = icon(BuildingOffice)
export const PeopleIcon = icon(Users)
export const PersonJoinedIcon = icon(UserPlus)
export const PersonLeftIcon = icon(UserMinus)
export const PictureIcon = icon(Image)
export const PinIcon = icon(PushPin)
export const PlantIcon = icon(PottedPlant)
export const PublishIcon = icon(PaperPlaneTilt)
export const QuoteIcon = icon(Quotes)
export const ReactIcon = icon(SmileySticker)
export const RedoIcon = icon(ArrowUUpRight)
export const ReplyIcon = icon(ArrowBendUpLeft)
export const RightIcon = icon(CaretRight)
export const RoomsIcon = icon(SquaresFour)
export const RotateIcon = icon(ArrowClockwise)
export const RugIcon = icon(Rug)
export const SearchIcon = icon(MagnifyingGlass)
export const SeatIcon = icon(Armchair)
export const SendIcon = icon(PaperPlaneRight)
export const ShareScreenIcon = icon(MonitorArrowUp)
export const ShiftKeyIcon = icon(ArrowFatUp)
export const ShowIcon = icon(Eye)
export const SignOutIcon = icon(SignOut)
export const SmileIcon = icon(Smiley)
export const StopSharingIcon = icon(StopCircle)
export const StorageIcon = icon(Dresser)
export const StrikeIcon = icon(TextStrikethrough)
export const SunIcon = icon(Sun)
export const SwitchIcon = icon(ArrowsLeftRight)
export const TableIcon = icon(PicnicTable)
export const TeamIcon = icon(UsersThree)
export const ToBottomIcon = icon(ArrowDown)
export const TreeIcon = icon(Tree)
export const UndoIcon = icon(ArrowUUpLeft)
export const UpIcon = icon(CaretUp)
export const WhiteboardIcon = icon(ChalkboardSimple)
