// First-run library: public-domain hymns, slide themes and an example service plan.

const HYMNS = [
  {
    id: 's-amazing-grace',
    title: 'Amazing Grace',
    author: 'John Newton',
    copyright: 'Public domain',
    lyrics: `Verse 1
Amazing grace! how sweet the sound
That saved a wretch like me!
I once was lost, but now am found;
Was blind, but now I see.

Verse 2
’Twas grace that taught my heart to fear,
And grace my fears relieved;
How precious did that grace appear
The hour I first believed!

Verse 3
Through many dangers, toils and snares,
I have already come;
’Tis grace hath brought me safe thus far,
And grace will lead me home.

Verse 4
The Lord has promised good to me,
His word my hope secures;
He will my shield and portion be
As long as life endures.

Verse 5
When we’ve been there ten thousand years,
Bright shining as the sun,
We’ve no less days to sing God’s praise
Than when we’d first begun.`
  },
  {
    id: 's-it-is-well',
    title: 'It Is Well with My Soul',
    author: 'Horatio G. Spafford',
    copyright: 'Public domain',
    lyrics: `Verse 1
When peace like a river attendeth my way,
When sorrows like sea billows roll;
Whatever my lot, Thou hast taught me to say,
It is well, it is well with my soul.

Chorus
It is well with my soul,
It is well, it is well with my soul.

Verse 2
Though Satan should buffet, though trials should come,
Let this blest assurance control,
That Christ has regarded my helpless estate,
And hath shed His own blood for my soul.

Verse 3
My sin, oh, the bliss of this glorious thought!
My sin, not in part but the whole,
Is nailed to the cross, and I bear it no more,
Praise the Lord, praise the Lord, O my soul!

Verse 4
And Lord, haste the day when my faith shall be sight,
The clouds be rolled back as a scroll;
The trump shall resound, and the Lord shall descend,
Even so, it is well with my soul.`
  },
  {
    id: 's-holy-holy-holy',
    title: 'Holy, Holy, Holy',
    author: 'Reginald Heber',
    copyright: 'Public domain',
    lyrics: `Verse 1
Holy, holy, holy! Lord God Almighty!
Early in the morning our song shall rise to Thee;
Holy, holy, holy, merciful and mighty!
God in three Persons, blessed Trinity!

Verse 2
Holy, holy, holy! All the saints adore Thee,
Casting down their golden crowns around the glassy sea;
Cherubim and seraphim falling down before Thee,
Which wert, and art, and evermore shalt be.

Verse 3
Holy, holy, holy! though the darkness hide Thee,
Though the eye of sinful man Thy glory may not see;
Only Thou art holy; there is none beside Thee,
Perfect in power, in love, and purity.

Verse 4
Holy, holy, holy! Lord God Almighty!
All Thy works shall praise Thy Name, in earth, and sky, and sea;
Holy, holy, holy; merciful and mighty!
God in three Persons, blessed Trinity!`
  },
  {
    id: 's-blessed-assurance',
    title: 'Blessed Assurance',
    author: 'Fanny Crosby',
    copyright: 'Public domain',
    lyrics: `Verse 1
Blessed assurance, Jesus is mine!
O what a foretaste of glory divine!
Heir of salvation, purchase of God,
Born of His Spirit, washed in His blood.

Chorus
This is my story, this is my song,
Praising my Saviour all the day long;
This is my story, this is my song,
Praising my Saviour all the day long.

Verse 2
Perfect submission, perfect delight,
Visions of rapture now burst on my sight;
Angels descending bring from above
Echoes of mercy, whispers of love.

Verse 3
Perfect submission, all is at rest,
I in my Saviour am happy and blest,
Watching and waiting, looking above,
Filled with His goodness, lost in His love.`
  },
  {
    id: 's-abide-with-me',
    title: 'Abide with Me',
    author: 'Henry F. Lyte',
    copyright: 'Public domain',
    lyrics: `Verse 1
Abide with me; fast falls the eventide;
The darkness deepens; Lord, with me abide.
When other helpers fail and comforts flee,
Help of the helpless, O abide with me.

Verse 2
Swift to its close ebbs out life’s little day;
Earth’s joys grow dim; its glories pass away;
Change and decay in all around I see;
O Thou who changest not, abide with me.

Verse 3
I need Thy presence every passing hour.
What but Thy grace can foil the tempter’s power?
Who, like Thyself, my guide and stay can be?
Through cloud and sunshine, Lord, abide with me.`
  }
];

function theme(id, name, o) {
  return {
    id,
    name,
    builtin: true,
    bg: { type: 'color', color: o.bg, path: null, dim: 0.35 },
    font: o.font || 'Georgia',
    color: o.color || '#FFFFFF',
    captionColor: o.caption || '#F0B44C',
    size: o.size || 76,
    align: o.align || 'center',
    shadow: o.shadow !== false,
    uppercase: !!o.uppercase
  };
}

function defaults() {
  const now = Date.now();
  return {
    settings: {
      uiTheme: { preset: 'light', customBase: 'light', customAccent: '#3443B8' },
      branding: {
        churchName: 'Your Church Name',
        welcomeLine: 'Welcome! We are glad you are here.',
        logoPath: null,
        showLogoOnSlides: false,
        logoCorner: 'top-right'
      },
      outputDisplayId: null,
      linesPerSlide: 4,
      versesPerSlide: 1,
      bibleId: 'KJV',
      showReference: true,
      advanceToNextItem: true,
      defaultSongTheme: 't-midnight',
      defaultBibleTheme: 't-scripture',
      defaultCountdownMinutes: 5,
      currentPlanId: 'plan-1',
      secondaryBibleId: null,
      remoteEnabled: false,
      remotePin: '',
      remotePort: 4316,
      stageDisplayId: null,
      streamDisplayId: null,
      stream: { position: 'bottom', size: 54, color: '#FFFFFF', band: '#000000', bandOpacity: 0.65, background: '#00FF00', showReference: true, showSongs: true, showBible: true },
      tickerRepeat: 3,
      tickerSpeed: 'normal',
      quickShortcut: 'CommandOrControl+Alt+B',
      checkUpdates: true,
      skippedVersion: null
    },
    songs: HYMNS.map((h) => ({ ...h, ccli: '', themeId: null, createdAt: now, updatedAt: now })),
    themes: [
      theme('t-midnight', 'Midnight blue', { bg: '#1A2238' }),
      theme('t-scripture', 'Scripture slate', { bg: '#23262E', size: 68 }),
      theme('t-black', 'Plain black', { bg: '#000000', font: 'Segoe UI', caption: '#FFFFFF' }),
      theme('t-paper', 'Paper (light)', { bg: '#F5F1E8', color: '#1C1F26', caption: '#8A3A10', shadow: false }),
      theme('t-teal-bold', 'Bold teal', { bg: '#0B3D3A', font: 'Arial Black', uppercase: true, size: 70, caption: '#9FE3D6' }),
      theme('t-sunrise', 'Sunrise', { bg: '#5A2A27', caption: '#F7C59F' })
    ],
    media: [],
    presentations: [],
    usage: [],
    favorites: [],
    recent: [],
    plans: [
      {
        id: 'plan-1',
        name: 'Sunday Service',
        date: new Date().toISOString().slice(0, 10),
        items: [
          { id: 'i1', type: 'countdown', title: 'Welcome and countdown', minutes: 5 },
          { id: 'i2', type: 'song', songId: 's-holy-holy-holy' },
          { id: 'i3', type: 'bible', book: 18, chapter: 23, vStart: 1, vEnd: 6 },
          { id: 'i4', type: 'song', songId: 's-it-is-well' },
          { id: 'i5', type: 'bible', book: 42, chapter: 3, vStart: 16, vEnd: 17 },
          { id: 'i6', type: 'song', songId: 's-amazing-grace' },
          { id: 'i7', type: 'logo', title: 'Benediction' }
        ]
      }
    ]
  };
}

module.exports = { defaults };
