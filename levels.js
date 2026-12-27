// Verified 100% BFS-solvable levels for SnapGrass Soccer Puzzle
// Grid legend: '#' = wall, '.' = unpainted floor, 'S' = ball start position
window.PUZZLE_LEVELS = [
  {
    "id": 1,
    "name": "Warm Up",
    "par": 8,
    "tiles": 21,
    "featured": false,
    "grid": [
      "#....",
      ".....",
      "...#.",
      "...#.",
      "..S#."
    ]
  },
  {
    "id": 2,
    "name": "Easy Slide",
    "par": 7,
    "tiles": 20,
    "featured": false,
    "grid": [
      ".....",
      ".....",
      ".####",
      ".....",
      "#S..."
    ]
  },
  {
    "id": 3,
    "name": "Corner Kick",
    "par": 11,
    "tiles": 19,
    "featured": false,
    "grid": [
      "##...",
      "..##.",
      ".....",
      "..#..",
      "...S#"
    ]
  },
  {
    "id": 4,
    "name": "Clean Sweep",
    "par": 12,
    "tiles": 22,
    "featured": false,
    "grid": [
      "....#",
      "....S",
      "..#..",
      "..##.",
      "..###",
      "#...."
    ]
  },
  {
    "id": 5,
    "name": "Side Step",
    "par": 11,
    "tiles": 21,
    "featured": false,
    "grid": [
      "#....#",
      "#.##.S",
      "......",
      ".###..",
      "....#."
    ]
  },
  {
    "id": 6,
    "name": "Half Time",
    "par": 15,
    "tiles": 28,
    "featured": false,
    "grid": [
      "#....#",
      ".....S",
      "...#..",
      "#..#..",
      "..##..",
      "...#.."
    ]
  },
  {
    "id": 7,
    "name": "Penalty Box",
    "par": 13,
    "tiles": 28,
    "featured": false,
    "grid": [
      "#S...#",
      "..#..#",
      "..#...",
      "......",
      "..##..",
      "...#.."
    ]
  },
  {
    "id": 8,
    "name": "Turf Twist",
    "par": 16,
    "tiles": 27,
    "featured": false,
    "grid": [
      ".....#",
      ".#...S",
      "..#...",
      "..#...",
      "..##.#",
      "#.#..."
    ]
  },
  {
    "id": 9,
    "name": "Goal Line",
    "par": 16,
    "tiles": 33,
    "featured": false,
    "grid": [
      "#....#",
      "##....",
      "......",
      "......",
      "#...#.",
      ".###S.",
      "......"
    ]
  },
  {
    "id": 10,
    "name": "Green Zone",
    "par": 17,
    "tiles": 31,
    "featured": false,
    "grid": [
      "#...#..",
      ".......",
      "...#S#.",
      "...#.##",
      ".#.#...",
      "##....."
    ]
  },
  {
    "id": 11,
    "name": "Cross Field",
    "par": 16,
    "tiles": 34,
    "featured": false,
    "grid": [
      ".#....#",
      "......#",
      ".......",
      "..#S#..",
      "..#.#..",
      "###....",
      "##..###"
    ]
  },
  {
    "id": 12,
    "name": "Midfield Maze",
    "par": 16,
    "tiles": 35,
    "featured": false,
    "grid": [
      "#.#S.##",
      "..#...#",
      "..###.#",
      "..#....",
      ".......",
      "..###..",
      "......."
    ]
  },
  {
    "id": 13,
    "name": "Curved Wall",
    "par": 21,
    "tiles": 34,
    "featured": false,
    "grid": [
      "##.....",
      ".......",
      "#...##.",
      "..##...",
      "....#..",
      "##..#.S",
      "##...##"
    ]
  },
  {
    "id": 14,
    "name": "Power Play",
    "par": 17,
    "tiles": 33,
    "featured": false,
    "grid": [
      "#....##",
      "#.#....",
      "#.#....",
      "..####.",
      "..#..#.",
      "..S..#.",
      "..##..."
    ]
  },
  {
    "id": 15,
    "name": "Final Stretch",
    "par": 21,
    "tiles": 41,
    "featured": false,
    "grid": [
      "##....#",
      "##...#.",
      "S.##...",
      ".......",
      ".#.....",
      ".#.....",
      "##.....",
      "##..#.."
    ]
  },
  {
    "id": 16,
    "name": "Twin Pillars",
    "par": 22,
    "tiles": 38,
    "featured": true,
    "grid": [
      "#.#..##",
      "#.....#",
      "#..#..S",
      ".#..#.#",
      ".#..#..",
      ".#..#..",
      ".......",
      "#...#.#"
    ]
  },
  {
    "id": 17,
    "name": "Winding Pitch",
    "par": 19,
    "tiles": 41,
    "featured": true,
    "grid": [
      "#.....#",
      "###.#..",
      "..#....",
      "..##...",
      ".....#.",
      "..#....",
      ".....##",
      ".#...S#"
    ]
  },
  {
    "id": 18,
    "name": "Champion Run",
    "par": 21,
    "tiles": 37,
    "featured": false,
    "grid": [
      ".....##",
      "##.#..#",
      ".#..#..",
      ".#..#..",
      "....#..",
      "....#..",
      "#...S##",
      "#.#..##"
    ]
  },
  {
    "id": 19,
    "name": "Grand Stadium",
    "par": 23,
    "tiles": 42,
    "featured": false,
    "grid": [
      ".#S....#",
      ".#......",
      "..###...",
      ".......#",
      "....##..",
      "#.....#.",
      "#.....##"
    ]
  },
  {
    "id": 20,
    "name": "World Cup Final",
    "par": 21,
    "tiles": 46,
    "featured": false,
    "grid": [
      "#..##.##",
      "#.....##",
      "...#....",
      "...#....",
      "...#....",
      "...#....",
      "#.###...",
      "#....#.S"
    ]
  }
];
