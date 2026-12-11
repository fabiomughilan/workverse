import React, { useEffect } from 'react'
import styled, { keyframes } from 'styled-components'
import PersonAddIcon from '@mui/icons-material/PersonAdd'
import PersonRemoveIcon from '@mui/icons-material/PersonRemove'
import MeetingRoomIcon from '@mui/icons-material/MeetingRoom'
import InfoIcon from '@mui/icons-material/Info'

import { useAppSelector, useAppDispatch } from '../hooks'
import { removeToast, ToastType } from '../stores/ToastStore'

const slideIn = keyframes`
  from { transform: translateX(120%); opacity: 0; }
  to   { transform: translateX(0);    opacity: 1; }
`

const Container = styled.div`
  position: fixed;
  top: 16px;
  right: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  z-index: 500;
  pointer-events: none;
`

const ToastEl = styled.div<{ $type: ToastType }>`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
  border-radius: 10px;
  background: #ffffff;
  border-left: 3px solid ${(p) =>
    p.$type === 'join' ? '#389252' :
    p.$type === 'leave' ? '#737373' :
    p.$type === 'zone' ? '#2563eb' : '#2563eb'};
  box-shadow: 0 4px 16px rgba(0,0,0,0.5);
  color: #262626;
  font-size: 13px;
  font-family: Arial, sans-serif;
  max-width: 280px;
  animation: ${slideIn} 0.3s ease;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`

const iconColor: Record<ToastType, string> = {
  join: '#389252',
  leave: '#737373',
  zone: '#2563eb',
  info: '#2563eb',
}

function ToastIcon({ type }: { type: ToastType }) {
  const color = iconColor[type]
  const sx = { fontSize: 16, color, flexShrink: 0 }
  if (type === 'join') return <PersonAddIcon sx={sx} />
  if (type === 'leave') return <PersonRemoveIcon sx={sx} />
  if (type === 'zone') return <MeetingRoomIcon sx={sx} />
  return <InfoIcon sx={sx} />
}

function ToastItem({ toast }: { toast: { id: string; type: ToastType; message: string } }) {
  const dispatch = useAppDispatch()

  useEffect(() => {
    const timer = setTimeout(() => dispatch(removeToast(toast.id)), 3500)
    return () => clearTimeout(timer)
  }, [toast.id, dispatch])

  return (
    <ToastEl $type={toast.type}>
      <ToastIcon type={toast.type} />
      {toast.message}
    </ToastEl>
  )
}

export default function ToastNotifications() {
  const toasts = useAppSelector((state) => state.toast.toasts)

  return (
    <Container>
      {toasts.slice(-5).map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </Container>
  )
}
