# Fields

Every item has a title, a cover and a barcode, the fields of its kind, and those of
your own copy. What is not filled in is not shown.

Fields that propose values accept any other one as well, because a collection always
holds something that nobody thought of. The key is the name of a field in the
[API](api.md) and in the table that you can [download](collection.md#taking-your-data-along).

## Games

The kind `game`.

| Field | Key | Form |
| --- | --- | --- |
| Platform | `platform` | Text, with 49 proposals such as PlayStation, PlayStation 2, PlayStation 3 |
| Region | `region` | Text, with 3 proposals such as PAL, NTSC-U, NTSC-J |
| Edition | `edition` | Text |
| Box language | `boxLanguage` | Text, with 12 proposals such as Several languages, English, Dutch |
| Genre | `genre` | Several texts |
| Developer | `developer` | Text |
| Publisher | `publisher` | Text |
| Released | `releaseDate` | Date: a year, a month or a day |
| Age rating | `ageRating` | Text |
| Code on disc or cartridge | `code` | Text |

## Films

The kind `film`.

| Field | Key | Form |
| --- | --- | --- |
| Format | `medium` | Text, with 9 proposals such as DVD, Blu-ray, 4K Ultra HD |
| Season | `season` | Text |
| Edition | `edition` | Text |
| Genre | `genre` | Several texts |
| Director | `director` | Several texts |
| Actors | `actors` | Several texts |
| Studio | `studio` | Text |
| Released | `releaseDate` | Date: a year, a month or a day |
| First released | `firstReleased` | Date: a year, a month or a day |
| Original title | `originalTitle` | Text |
| Running time | `runtime` | Number, in min |
| Discs | `discs` | Number |
| Spoken languages | `audioLanguages` | Several texts |
| Subtitles | `subtitles` | Several texts |
| Region code | `regionCode` | Text, with 5 proposals such as 2, B, Region free |
| Age rating | `ageRating` | Text |

## Music

The kind `music`.

| Field | Key | Form |
| --- | --- | --- |
| Artist | `artist` | Text |
| Format | `medium` | Text, with 11 proposals such as CD, LP, 10-inch record |
| Edition | `edition` | Text |
| Genre | `genre` | Several texts |
| Label | `label` | Text |
| Released | `releaseDate` | Date: a year, a month or a day |
| First released | `firstReleased` | Date: a year, a month or a day |
| Running time | `runtime` | Number, in min |
| Discs | `discs` | Number |
| Tracks | `tracks` | Number |
| Catalogue number | `code` | Text |

## Books

The kind `book`.

| Field | Key | Form |
| --- | --- | --- |
| Author | `author` | Several texts |
| Series | `series` | Text |
| Volume | `volume` | Text |
| Binding | `binding` | Text, with 7 proposals such as Paperback, Hardcover, Mass-market paperback |
| Edition | `edition` | Text |
| Language | `language` | Text, with 14 proposals such as English, Dutch, French |
| Genre | `genre` | Several texts |
| Publisher | `publisher` | Text |
| Released | `releaseDate` | Date: a year, a month or a day |
| First released | `firstReleased` | Date: a year, a month or a day |
| Original title | `originalTitle` | Text |
| Pages | `pages` | Number |

## Other

The kind `other`.

| Field | Key | Form |
| --- | --- | --- |
| Brand | `brand` | Text |
| Edition | `edition` | Text |
| Released | `releaseDate` | Date: a year, a month or a day |
| Type number | `code` | Text |

## My copy

For every kind, as far as it makes sense there.

| Field | Key | Form |
| --- | --- | --- |
| Completeness | `completeness` | Loose, With box, Complete, Sealed |
| Condition | `condition` | As new, Very good, Good, Fair, Poor |
| Place | `location` | One of [your places](collection.md#your-places) |
| My rating | `rating` | 1 to 5 stars |
| Played | `progress` | To play, Playing, Finished, Stopped |
| Finished on | `finishedOn` | Date: a year, a month or a day |
| Bought on | `boughtOn` | Date: a year, a month or a day |
| Price paid | `price` | Amount |
| Bought at | `boughtAt` | Text |
| Tags | `tags` | Several texts |
| Notes | `notes` | Text of several lines |
