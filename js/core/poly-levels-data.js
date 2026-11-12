/**
 * Polyomino 50 关关卡数据 (全量通过唯一解回归校验)
 */
module.exports = [
  {
    "id": "poly-1",
    "name": "入门",
    "diff": "简单",
    "rows": 3,
    "cols": 4,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 0
      },
      {
        "shape": "T4",
        "rot": 1,
        "r": 0,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 2,
        "r": 1,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 3,
        "v": 4
      },
      {
        "r": 1,
        "c": 1,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-2",
    "name": "简单",
    "diff": "简单",
    "rows": 3,
    "cols": 4,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 1,
        "c": 0
      },
      {
        "shape": "L3",
        "rot": 0,
        "r": 1,
        "c": 2
      },
      {
        "shape": "L3",
        "rot": 2,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L3",
        "rot": 2,
        "r": 0,
        "c": 2
      }
    ],
    "clueCells": [
      {
        "r": 1,
        "c": 0,
        "v": 3
      },
      {
        "r": 1,
        "c": 2,
        "v": 3
      },
      {
        "r": 0,
        "c": 0,
        "v": 3
      },
      {
        "r": 0,
        "c": 2,
        "v": 3
      }
    ]
  },
  {
    "id": "poly-3",
    "name": "简单",
    "diff": "简单",
    "rows": 3,
    "cols": 5,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 1,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 2
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 1,
        "v": 3
      },
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 1,
        "c": 4,
        "v": 4
      },
      {
        "r": 0,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-4",
    "name": "简单",
    "diff": "简单",
    "rows": 4,
    "cols": 4,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 2,
        "r": 1,
        "c": 2
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 2,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 1,
        "v": 4
      },
      {
        "r": 1,
        "c": 2,
        "v": 4
      },
      {
        "r": 2,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-5",
    "name": "简单",
    "diff": "简单",
    "rows": 4,
    "cols": 4,
    "pieces": [
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "T4",
        "rot": 1,
        "r": 0,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 2,
        "r": 2,
        "c": 1
      },
      {
        "shape": "T4",
        "rot": 3,
        "r": 1,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 3,
        "v": 4
      },
      {
        "r": 2,
        "c": 2,
        "v": 4
      },
      {
        "r": 1,
        "c": 0,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-6",
    "name": "中等",
    "diff": "中等",
    "rows": 4,
    "cols": 4,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 1,
        "c": 1
      },
      {
        "shape": "L3",
        "rot": 0,
        "r": 2,
        "c": 0
      },
      {
        "shape": "L3",
        "rot": 3,
        "r": 0,
        "c": 2
      },
      {
        "shape": "L3",
        "rot": 3,
        "r": 2,
        "c": 2
      },
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 1,
        "c": 1,
        "v": 3
      },
      {
        "r": 2,
        "c": 0,
        "v": 3
      },
      {
        "r": 0,
        "c": 3,
        "v": 3
      },
      {
        "r": 2,
        "c": 3,
        "v": 3
      },
      {
        "r": 0,
        "c": 0,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-7",
    "name": "中等",
    "diff": "中等",
    "rows": 3,
    "cols": 6,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L3",
        "rot": 2,
        "r": 0,
        "c": 2
      },
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 2,
        "r": 0,
        "c": 4
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 1,
        "c": 2
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 1,
        "v": 3
      },
      {
        "r": 0,
        "c": 2,
        "v": 3
      },
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 4,
        "v": 4
      },
      {
        "r": 1,
        "c": 4,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-8",
    "name": "中等",
    "diff": "中等",
    "rows": 3,
    "cols": 6,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 1,
        "c": 0
      },
      {
        "shape": "L3",
        "rot": 3,
        "r": 0,
        "c": 2
      },
      {
        "shape": "L4",
        "rot": 2,
        "r": 0,
        "c": 4
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 1,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 1,
        "c": 0,
        "v": 3
      },
      {
        "r": 0,
        "c": 3,
        "v": 3
      },
      {
        "r": 0,
        "c": 4,
        "v": 4
      },
      {
        "r": 1,
        "c": 4,
        "v": 4
      },
      {
        "r": 0,
        "c": 0,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-9",
    "name": "中等",
    "diff": "中等",
    "rows": 3,
    "cols": 6,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 0,
        "c": 2
      },
      {
        "shape": "L3",
        "rot": 1,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 1,
        "c": 3
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 3
      },
      {
        "shape": "T4",
        "rot": 2,
        "r": 1,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 2,
        "v": 3
      },
      {
        "r": 0,
        "c": 0,
        "v": 3
      },
      {
        "r": 1,
        "c": 5,
        "v": 4
      },
      {
        "r": 0,
        "c": 3,
        "v": 4
      },
      {
        "r": 1,
        "c": 1,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-10",
    "name": "中等",
    "diff": "中等",
    "rows": 4,
    "cols": 5,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 0,
        "r": 1,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 0,
        "r": 1,
        "c": 2
      },
      {
        "shape": "L4",
        "rot": 2,
        "r": 0,
        "c": 0
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 1,
        "r": 1,
        "c": 3
      }
    ],
    "clueCells": [
      {
        "r": 1,
        "c": 0,
        "v": 4
      },
      {
        "r": 1,
        "c": 2,
        "v": 4
      },
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 2,
        "v": 4
      },
      {
        "r": 1,
        "c": 4,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-11",
    "name": "较难",
    "diff": "较难",
    "rows": 4,
    "cols": 5,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L3",
        "rot": 0,
        "r": 2,
        "c": 0
      },
      {
        "shape": "L3",
        "rot": 2,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L3",
        "rot": 2,
        "r": 0,
        "c": 3
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 1,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 2,
        "c": 2
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 0,
        "v": 3
      },
      {
        "r": 2,
        "c": 0,
        "v": 3
      },
      {
        "r": 0,
        "c": 1,
        "v": 3
      },
      {
        "r": 0,
        "c": 3,
        "v": 3
      },
      {
        "r": 1,
        "c": 3,
        "v": 4
      },
      {
        "r": 2,
        "c": 4,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-12",
    "name": "较难",
    "diff": "较难",
    "rows": 4,
    "cols": 5,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 0,
        "c": 2
      },
      {
        "shape": "L3",
        "rot": 0,
        "r": 1,
        "c": 1
      },
      {
        "shape": "L3",
        "rot": 0,
        "r": 2,
        "c": 0
      },
      {
        "shape": "L3",
        "rot": 1,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 2,
        "r": 0,
        "c": 3
      },
      {
        "shape": "T4",
        "rot": 2,
        "r": 2,
        "c": 2
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 2,
        "v": 3
      },
      {
        "r": 1,
        "c": 1,
        "v": 3
      },
      {
        "r": 2,
        "c": 0,
        "v": 3
      },
      {
        "r": 0,
        "c": 0,
        "v": 3
      },
      {
        "r": 0,
        "c": 3,
        "v": 4
      },
      {
        "r": 2,
        "c": 3,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-13",
    "name": "较难",
    "diff": "较难",
    "rows": 4,
    "cols": 5,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L3",
        "rot": 0,
        "r": 2,
        "c": 0
      },
      {
        "shape": "L3",
        "rot": 0,
        "r": 2,
        "c": 3
      },
      {
        "shape": "L3",
        "rot": 2,
        "r": 2,
        "c": 1
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 1
      },
      {
        "shape": "T4",
        "rot": 1,
        "r": 0,
        "c": 3
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 0,
        "v": 3
      },
      {
        "r": 2,
        "c": 0,
        "v": 3
      },
      {
        "r": 2,
        "c": 3,
        "v": 3
      },
      {
        "r": 2,
        "c": 1,
        "v": 3
      },
      {
        "r": 0,
        "c": 1,
        "v": 4
      },
      {
        "r": 0,
        "c": 4,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-14",
    "name": "较难",
    "diff": "较难",
    "rows": 3,
    "cols": 7,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 0,
        "c": 3
      },
      {
        "shape": "L3",
        "rot": 0,
        "r": 1,
        "c": 0
      },
      {
        "shape": "L3",
        "rot": 0,
        "r": 1,
        "c": 2
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 1,
        "c": 4
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 4
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 3,
        "v": 3
      },
      {
        "r": 1,
        "c": 0,
        "v": 3
      },
      {
        "r": 1,
        "c": 2,
        "v": 3
      },
      {
        "r": 1,
        "c": 6,
        "v": 4
      },
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 4,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-15",
    "name": "较难",
    "diff": "较难",
    "rows": 4,
    "cols": 6,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 2,
        "r": 0,
        "c": 4
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 2,
        "c": 0
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 1,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 2,
        "r": 2,
        "c": 3
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 1,
        "v": 4
      },
      {
        "r": 0,
        "c": 4,
        "v": 4
      },
      {
        "r": 2,
        "c": 2,
        "v": 4
      },
      {
        "r": 1,
        "c": 2,
        "v": 4
      },
      {
        "r": 2,
        "c": 4,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-16",
    "name": "较难",
    "diff": "较难",
    "rows": 4,
    "cols": 6,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 0,
        "r": 1,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 0,
        "r": 1,
        "c": 3
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 3
      },
      {
        "shape": "T4",
        "rot": 1,
        "r": 1,
        "c": 1
      },
      {
        "shape": "T4",
        "rot": 1,
        "r": 1,
        "c": 4
      }
    ],
    "clueCells": [
      {
        "r": 1,
        "c": 0,
        "v": 4
      },
      {
        "r": 1,
        "c": 3,
        "v": 4
      },
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 3,
        "v": 4
      },
      {
        "r": 1,
        "c": 2,
        "v": 4
      },
      {
        "r": 1,
        "c": 5,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-17",
    "name": "简单",
    "diff": "简单",
    "rows": 3,
    "cols": 6,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 1,
        "c": 0
      },
      {
        "shape": "L3",
        "rot": 0,
        "r": 1,
        "c": 2
      },
      {
        "shape": "L3",
        "rot": 0,
        "r": 1,
        "c": 4
      },
      {
        "shape": "L3",
        "rot": 2,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L3",
        "rot": 2,
        "r": 0,
        "c": 2
      },
      {
        "shape": "L3",
        "rot": 2,
        "r": 0,
        "c": 4
      }
    ],
    "clueCells": [
      {
        "r": 1,
        "c": 0,
        "v": 3
      },
      {
        "r": 1,
        "c": 2,
        "v": 3
      },
      {
        "r": 1,
        "c": 4,
        "v": 3
      },
      {
        "r": 0,
        "c": 0,
        "v": 3
      },
      {
        "r": 0,
        "c": 2,
        "v": 3
      },
      {
        "r": 0,
        "c": 4,
        "v": 3
      }
    ]
  },
  {
    "id": "poly-18",
    "name": "简单",
    "diff": "简单",
    "rows": 3,
    "cols": 7,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 1,
        "c": 2
      },
      {
        "shape": "L3",
        "rot": 1,
        "r": 0,
        "c": 5
      },
      {
        "shape": "L3",
        "rot": 3,
        "r": 0,
        "c": 3
      },
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 1,
        "c": 4
      }
    ],
    "clueCells": [
      {
        "r": 1,
        "c": 2,
        "v": 3
      },
      {
        "r": 0,
        "c": 5,
        "v": 3
      },
      {
        "r": 0,
        "c": 4,
        "v": 3
      },
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 1,
        "v": 4
      },
      {
        "r": 1,
        "c": 6,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-19",
    "name": "简单",
    "diff": "简单",
    "rows": 3,
    "cols": 7,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L3",
        "rot": 0,
        "r": 1,
        "c": 5
      },
      {
        "shape": "L3",
        "rot": 2,
        "r": 0,
        "c": 5
      },
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 1,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 2
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 1,
        "v": 3
      },
      {
        "r": 1,
        "c": 5,
        "v": 3
      },
      {
        "r": 0,
        "c": 5,
        "v": 3
      },
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 1,
        "c": 4,
        "v": 4
      },
      {
        "r": 0,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-20",
    "name": "简单",
    "diff": "简单",
    "rows": 4,
    "cols": 6,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 0,
        "r": 1,
        "c": 4
      },
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 2,
        "r": 0,
        "c": 4
      },
      {
        "shape": "L4",
        "rot": 2,
        "r": 1,
        "c": 2
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 2,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 1,
        "c": 4,
        "v": 4
      },
      {
        "r": 0,
        "c": 1,
        "v": 4
      },
      {
        "r": 0,
        "c": 4,
        "v": 4
      },
      {
        "r": 1,
        "c": 2,
        "v": 4
      },
      {
        "r": 2,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-21",
    "name": "中等",
    "diff": "中等",
    "rows": 3,
    "cols": 8,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 4
      },
      {
        "shape": "T4",
        "rot": 1,
        "r": 0,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 1,
        "r": 0,
        "c": 6
      },
      {
        "shape": "T4",
        "rot": 2,
        "r": 1,
        "c": 0
      },
      {
        "shape": "T4",
        "rot": 2,
        "r": 1,
        "c": 4
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 4,
        "v": 4
      },
      {
        "r": 0,
        "c": 3,
        "v": 4
      },
      {
        "r": 0,
        "c": 7,
        "v": 4
      },
      {
        "r": 1,
        "c": 1,
        "v": 4
      },
      {
        "r": 1,
        "c": 5,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-22",
    "name": "中等",
    "diff": "中等",
    "rows": 3,
    "cols": 8,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L3",
        "rot": 2,
        "r": 0,
        "c": 2
      },
      {
        "shape": "L3",
        "rot": 2,
        "r": 0,
        "c": 4
      },
      {
        "shape": "L3",
        "rot": 2,
        "r": 0,
        "c": 6
      },
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 1,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 2,
        "r": 1,
        "c": 5
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 1,
        "v": 3
      },
      {
        "r": 0,
        "c": 2,
        "v": 3
      },
      {
        "r": 0,
        "c": 4,
        "v": 3
      },
      {
        "r": 0,
        "c": 6,
        "v": 3
      },
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 1,
        "c": 4,
        "v": 4
      },
      {
        "r": 1,
        "c": 6,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-23",
    "name": "中等",
    "diff": "中等",
    "rows": 3,
    "cols": 4,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 0
      },
      {
        "shape": "T4",
        "rot": 1,
        "r": 0,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 2,
        "r": 1,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 2,
        "v": 4
      },
      {
        "r": 0,
        "c": 3,
        "v": 4
      },
      {
        "r": 1,
        "c": 1,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-24",
    "name": "中等",
    "diff": "中等",
    "rows": 3,
    "cols": 4,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 0
      },
      {
        "shape": "T4",
        "rot": 1,
        "r": 0,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 2,
        "r": 1,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 1,
        "v": 4
      },
      {
        "r": 0,
        "c": 3,
        "v": 4
      },
      {
        "r": 1,
        "c": 1,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-25",
    "name": "中等",
    "diff": "中等",
    "rows": 3,
    "cols": 4,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 0
      },
      {
        "shape": "T4",
        "rot": 1,
        "r": 0,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 2,
        "r": 1,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 1,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 3,
        "v": 4
      },
      {
        "r": 1,
        "c": 1,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-26",
    "name": "中等",
    "diff": "中等",
    "rows": 3,
    "cols": 4,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 0
      },
      {
        "shape": "T4",
        "rot": 1,
        "r": 0,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 2,
        "r": 1,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 1,
        "c": 3,
        "v": 4
      },
      {
        "r": 1,
        "c": 1,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-27",
    "name": "中等",
    "diff": "中等",
    "rows": 3,
    "cols": 4,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 0
      },
      {
        "shape": "T4",
        "rot": 1,
        "r": 0,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 2,
        "r": 1,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 2,
        "c": 3,
        "v": 4
      },
      {
        "r": 1,
        "c": 1,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-28",
    "name": "中等",
    "diff": "中等",
    "rows": 3,
    "cols": 4,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 0
      },
      {
        "shape": "T4",
        "rot": 1,
        "r": 0,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 2,
        "r": 1,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 1,
        "c": 2,
        "v": 4
      },
      {
        "r": 1,
        "c": 1,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-29",
    "name": "中等",
    "diff": "中等",
    "rows": 3,
    "cols": 4,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 0
      },
      {
        "shape": "T4",
        "rot": 1,
        "r": 0,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 2,
        "r": 1,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 3,
        "v": 4
      },
      {
        "r": 2,
        "c": 0,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-30",
    "name": "中等",
    "diff": "中等",
    "rows": 3,
    "cols": 4,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 1,
        "c": 0
      },
      {
        "shape": "L3",
        "rot": 0,
        "r": 1,
        "c": 2
      },
      {
        "shape": "L3",
        "rot": 2,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L3",
        "rot": 2,
        "r": 0,
        "c": 2
      }
    ],
    "clueCells": [
      {
        "r": 1,
        "c": 0,
        "v": 3
      },
      {
        "r": 1,
        "c": 2,
        "v": 3
      },
      {
        "r": 0,
        "c": 1,
        "v": 3
      },
      {
        "r": 0,
        "c": 2,
        "v": 3
      }
    ]
  },
  {
    "id": "poly-31",
    "name": "进阶",
    "diff": "进阶",
    "rows": 3,
    "cols": 4,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      },
      {
        "shape": "L3"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 1,
        "c": 0
      },
      {
        "shape": "L3",
        "rot": 0,
        "r": 1,
        "c": 2
      },
      {
        "shape": "L3",
        "rot": 2,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L3",
        "rot": 2,
        "r": 0,
        "c": 2
      }
    ],
    "clueCells": [
      {
        "r": 1,
        "c": 0,
        "v": 3
      },
      {
        "r": 1,
        "c": 2,
        "v": 3
      },
      {
        "r": 0,
        "c": 0,
        "v": 3
      },
      {
        "r": 0,
        "c": 3,
        "v": 3
      }
    ]
  },
  {
    "id": "poly-32",
    "name": "进阶",
    "diff": "进阶",
    "rows": 3,
    "cols": 5,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 1,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 2
      }
    ],
    "clueCells": [
      {
        "r": 1,
        "c": 1,
        "v": 3
      },
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 1,
        "c": 4,
        "v": 4
      },
      {
        "r": 0,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-33",
    "name": "进阶",
    "diff": "进阶",
    "rows": 3,
    "cols": 5,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 1,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 2
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 1,
        "v": 3
      },
      {
        "r": 1,
        "c": 0,
        "v": 4
      },
      {
        "r": 1,
        "c": 4,
        "v": 4
      },
      {
        "r": 0,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-34",
    "name": "进阶",
    "diff": "进阶",
    "rows": 3,
    "cols": 5,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 1,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 2
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 1,
        "v": 3
      },
      {
        "r": 2,
        "c": 0,
        "v": 4
      },
      {
        "r": 1,
        "c": 4,
        "v": 4
      },
      {
        "r": 0,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-35",
    "name": "进阶",
    "diff": "进阶",
    "rows": 3,
    "cols": 5,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 1,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 2
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 1,
        "v": 3
      },
      {
        "r": 2,
        "c": 1,
        "v": 4
      },
      {
        "r": 1,
        "c": 4,
        "v": 4
      },
      {
        "r": 0,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-36",
    "name": "进阶",
    "diff": "进阶",
    "rows": 3,
    "cols": 5,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 1,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 2
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 1,
        "v": 3
      },
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 2,
        "c": 2,
        "v": 4
      },
      {
        "r": 0,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-37",
    "name": "进阶",
    "diff": "进阶",
    "rows": 3,
    "cols": 5,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 1,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 2
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 1,
        "v": 3
      },
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 2,
        "c": 3,
        "v": 4
      },
      {
        "r": 0,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-38",
    "name": "进阶",
    "diff": "进阶",
    "rows": 3,
    "cols": 5,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 1,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 2
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 1,
        "v": 3
      },
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 2,
        "c": 4,
        "v": 4
      },
      {
        "r": 0,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-39",
    "name": "进阶",
    "diff": "进阶",
    "rows": 3,
    "cols": 5,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 1,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 2
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 1,
        "v": 3
      },
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 1,
        "c": 4,
        "v": 4
      },
      {
        "r": 0,
        "c": 3,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-40",
    "name": "进阶",
    "diff": "进阶",
    "rows": 3,
    "cols": 5,
    "pieces": [
      {
        "shape": "L3"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "T4"
      }
    ],
    "solution": [
      {
        "shape": "L3",
        "rot": 0,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 1,
        "c": 2
      },
      {
        "shape": "T4",
        "rot": 0,
        "r": 0,
        "c": 2
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 1,
        "v": 3
      },
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 1,
        "c": 4,
        "v": 4
      },
      {
        "r": 0,
        "c": 4,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-41",
    "name": "挑战",
    "diff": "挑战",
    "rows": 4,
    "cols": 4,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 2,
        "r": 1,
        "c": 2
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 2,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 1,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 1,
        "v": 4
      },
      {
        "r": 1,
        "c": 2,
        "v": 4
      },
      {
        "r": 2,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-42",
    "name": "挑战",
    "diff": "挑战",
    "rows": 4,
    "cols": 4,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 2,
        "r": 1,
        "c": 2
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 2,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 2,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 1,
        "v": 4
      },
      {
        "r": 1,
        "c": 2,
        "v": 4
      },
      {
        "r": 2,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-43",
    "name": "挑战",
    "diff": "挑战",
    "rows": 4,
    "cols": 4,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 2,
        "r": 1,
        "c": 2
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 2,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 2,
        "c": 1,
        "v": 4
      },
      {
        "r": 0,
        "c": 1,
        "v": 4
      },
      {
        "r": 1,
        "c": 2,
        "v": 4
      },
      {
        "r": 2,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-44",
    "name": "挑战",
    "diff": "挑战",
    "rows": 4,
    "cols": 4,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 2,
        "r": 1,
        "c": 2
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 2,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 3,
        "v": 4
      },
      {
        "r": 1,
        "c": 2,
        "v": 4
      },
      {
        "r": 2,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-45",
    "name": "挑战",
    "diff": "挑战",
    "rows": 4,
    "cols": 4,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 2,
        "r": 1,
        "c": 2
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 2,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 2,
        "v": 4
      },
      {
        "r": 1,
        "c": 2,
        "v": 4
      },
      {
        "r": 2,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-46",
    "name": "挑战",
    "diff": "挑战",
    "rows": 4,
    "cols": 4,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 2,
        "r": 1,
        "c": 2
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 2,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 1,
        "c": 1,
        "v": 4
      },
      {
        "r": 1,
        "c": 2,
        "v": 4
      },
      {
        "r": 2,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-47",
    "name": "挑战",
    "diff": "挑战",
    "rows": 4,
    "cols": 4,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 2,
        "r": 1,
        "c": 2
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 2,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 1,
        "v": 4
      },
      {
        "r": 3,
        "c": 3,
        "v": 4
      },
      {
        "r": 2,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-48",
    "name": "挑战",
    "diff": "挑战",
    "rows": 4,
    "cols": 4,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 2,
        "r": 1,
        "c": 2
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 2,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 1,
        "v": 4
      },
      {
        "r": 2,
        "c": 3,
        "v": 4
      },
      {
        "r": 2,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-49",
    "name": "挑战",
    "diff": "挑战",
    "rows": 4,
    "cols": 4,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 2,
        "r": 1,
        "c": 2
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 2,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 1,
        "v": 4
      },
      {
        "r": 1,
        "c": 3,
        "v": 4
      },
      {
        "r": 2,
        "c": 2,
        "v": 4
      }
    ]
  },
  {
    "id": "poly-50",
    "name": "挑战",
    "diff": "挑战",
    "rows": 4,
    "cols": 4,
    "pieces": [
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      },
      {
        "shape": "L4"
      }
    ],
    "solution": [
      {
        "shape": "L4",
        "rot": 0,
        "r": 0,
        "c": 0
      },
      {
        "shape": "L4",
        "rot": 1,
        "r": 0,
        "c": 1
      },
      {
        "shape": "L4",
        "rot": 2,
        "r": 1,
        "c": 2
      },
      {
        "shape": "L4",
        "rot": 3,
        "r": 2,
        "c": 0
      }
    ],
    "clueCells": [
      {
        "r": 0,
        "c": 0,
        "v": 4
      },
      {
        "r": 0,
        "c": 1,
        "v": 4
      },
      {
        "r": 1,
        "c": 2,
        "v": 4
      },
      {
        "r": 3,
        "c": 0,
        "v": 4
      }
    ]
  }
];
