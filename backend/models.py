"""Pydantic models shared across all route modules."""
from __future__ import annotations

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, EmailStr, Field

from core import DEFAULT_VOUCHER_TITLE, DEFAULT_VOUCHER_TEXT


# --------------------------------------------------------------------- Auth
class MagicLinkRequest(BaseModel):
    email: EmailStr


class MagicLinkResponse(BaseModel):
    message: str
    dev_link: Optional[str] = None


class VerifyTokenRequest(BaseModel):
    token: str


class AuthMe(BaseModel):
    email: EmailStr
    is_super_admin: bool


class DemoLoginRequest(BaseModel):
    password: str


class AdminUserCreate(BaseModel):
    email: EmailStr


class AdminUser(BaseModel):
    email: EmailStr
    is_super_admin: bool = False
    created_at: datetime


# --------------------------------------------------------------------- Songs
class Song(BaseModel):
    id: str
    title: str
    artist: str
    artwork_url: Optional[str] = None
    preview_url: Optional[str] = None
    spotify_url: Optional[str] = None
    order: int = 0


class SongCreate(BaseModel):
    title: str
    artist: str
    artwork_url: Optional[str] = None
    preview_url: Optional[str] = None
    spotify_url: Optional[str] = None


class SongUpdate(BaseModel):
    title: Optional[str] = None
    artist: Optional[str] = None
    artwork_url: Optional[str] = None
    preview_url: Optional[str] = None
    spotify_url: Optional[str] = None
    order: Optional[int] = None


class ReorderRequest(BaseModel):
    song_ids: List[str]


class BulkDeleteRequest(BaseModel):
    song_ids: List[str]


# --------------------------------------------------------------------- Events
class EventCreate(BaseModel):
    title: str
    genre: Optional[str] = None
    location: str
    event_date: datetime
    voting_end: datetime
    voucher_threshold: int = Field(default=10, ge=1)
    voucher_enabled: bool = True
    voucher_title: Optional[str] = None
    voucher_text: Optional[str] = None
    show_live_top3: bool = True
    countdown_start_rank: Optional[int] = None
    group_id: Optional[str] = None


class EventUpdate(BaseModel):
    title: Optional[str] = None
    genre: Optional[str] = None
    location: Optional[str] = None
    event_date: Optional[datetime] = None
    voting_end: Optional[datetime] = None
    voucher_threshold: Optional[int] = Field(default=None, ge=1)
    voucher_enabled: Optional[bool] = None
    voucher_title: Optional[str] = None
    voucher_text: Optional[str] = None
    show_live_top3: Optional[bool] = None
    countdown_start_rank: Optional[int] = None
    now_playing_song_id: Optional[str] = None


class EventStatusUpdate(BaseModel):
    status: str
    confirm: bool = False


class Event(BaseModel):
    id: str
    slug: str
    title: str
    genre: Optional[str] = None
    location: str
    event_date: datetime
    voting_end: datetime
    voucher_threshold: int = 10
    voucher_enabled: bool = True
    voucher_title: str = DEFAULT_VOUCHER_TITLE
    voucher_text: str = DEFAULT_VOUCHER_TEXT
    show_live_top3: bool = True
    countdown_start_rank: Optional[int] = None
    now_playing_song_id: Optional[str] = None
    active: bool = True
    status: str = "draft"
    frozen: bool = False
    group_id: Optional[str] = None
    created_at: datetime
    songs: List[Song] = []
    total_ratings: int = 0
    unique_guests: int = 0
    vouchers_count: int = 0


# --------------------------------------------------------------------- Public / rating / voucher
class RateRequest(BaseModel):
    guest_id: str
    song_id: str
    rating: int = Field(..., ge=1, le=5)


class VoucherRequest(BaseModel):
    guest_id: str
    email: EmailStr


class VoucherResponse(BaseModel):
    code: str
    event_title: str


class HeartbeatRequest(BaseModel):
    guest_id: str


class LiveGuestEntry(BaseModel):
    guest_id: str
    rated: int
    last_seen: datetime


# --------------------------------------------------------------------- Analytics
class SongAnalytics(BaseModel):
    id: str
    title: str
    artist: str
    artwork_url: Optional[str] = None
    avg_rating: float
    rating_count: int
    rank: int


class EventAnalytics(BaseModel):
    event_id: str
    event_title: str
    total_ratings: int
    unique_guests: int
    vouchers_claimed: int
    ranking: List[SongAnalytics]


class VoucherEntry(BaseModel):
    code: str
    email: Optional[str]
    created_at: datetime


# --------------------------------------------------------------------- Groups
class Group(BaseModel):
    id: str
    slug: str
    name: str
    created_at: datetime
    active: bool = True
    public: bool = True


class GroupMember(BaseModel):
    email: str
    role: str
    status: str


class GroupDetail(Group):
    my_role: str
    members: List[GroupMember]


class GroupCreate(BaseModel):
    name: str
    public: bool = True


class GroupUpdate(BaseModel):
    name: Optional[str] = None
    public: Optional[bool] = None
    active: Optional[bool] = None


class GroupInviteCreate(BaseModel):
    email: Optional[EmailStr] = None
    role: str = "co_organizer"


class GroupInviteAccept(BaseModel):
    token: str


class MemberRoleUpdate(BaseModel):
    role: Optional[str] = None
    status: Optional[str] = None


# --------------------------------------------------------------------- Magic event
class MagicPreview(BaseModel):
    genre: str
    itunes_term: str
    location: str


class MagicCreateRequest(BaseModel):
    genre: Optional[str] = None
    itunes_term: Optional[str] = None
    location: Optional[str] = None


# --------------------------------------------------------------------- Public-facing
class PublicSong(BaseModel):
    id: str
    title: str
    artist: str
    artwork_url: Optional[str] = None
    preview_url: Optional[str] = None
    spotify_url: Optional[str] = None


class PublicEvent(BaseModel):
    id: str
    slug: str
    title: str
    genre: Optional[str] = None
    location: str
    event_date: datetime
    voting_end: datetime
    voting_open: bool
    status: str = "draft"
    voucher_threshold: int = 10
    voucher_enabled: bool = True
    voucher_title: str = DEFAULT_VOUCHER_TITLE
    voucher_text: str = DEFAULT_VOUCHER_TEXT
    show_live_top3: bool = True
    songs: List[PublicSong]


class PublicEventSummary(BaseModel):
    slug: str
    title: str
    genre: Optional[str] = None
    location: str
    event_date: datetime
    voting_end: datetime
    voting_open: bool
    status: str = "draft"
    song_count: int


# --------------------------------------------------------------------- Facts
class FactApprovalUpdate(BaseModel):
    approved: Optional[bool] = None
    text: Optional[str] = None
