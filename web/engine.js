// One in-memory referee per host. The shared rules use stages for pending
// decisions. Replaying accepted inputs, timestamps and random draws reconstructs
// their continuations after the host refreshes, without sending the journal.
window.createCoupTable = function(saved) {
  'use strict';
  const modules = Object.create(null);
  const pool = new Uint32Array(1);
  let event, index;
  const Date = {now:()=>event?.at ?? globalThis.Date.now()};
  function record(make) {
    if(index === event.r.length) event.r.push(make());
    return event.r[index++];
  }
  const rng = {
    randomInt(min,max) {
      if (max===undefined) {max=min;min=0}
      const width=max-min, bound=Math.floor(4294967296/width)*width;
      return record(()=>{
        do { crypto.getRandomValues(pool) } while(pool[0]>=bound);
        return min+pool[0]%width;
      });
    },
    randomUUID() {
      return record(()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join(''));
    }
  };
  const cache = {'node:crypto':rng};
  function load(name) {
    if (cache[name]) return cache[name];
    const module={exports:{}};
    modules[name](load,module);
    return cache[name]=module.exports;
  }
  modules["./QR8bitByte"] = function(require,module){
var QRMode = require('./QRMode');

function QR8bitByte(data) {
	this.mode = QRMode.MODE_8BIT_BYTE;
	this.data = data;
}

QR8bitByte.prototype = {

	getLength : function() {
		return this.data.length;
	},

	write : function(buffer) {
		for (var i = 0; i < this.data.length; i++) {
			// not JIS ...
			buffer.put(this.data.charCodeAt(i), 8);
		}
	}
};

module.exports = QR8bitByte;

};
modules["./QRBitBuffer"] = function(require,module){
function QRBitBuffer() {
	this.buffer = [];
	this.length = 0;
}

QRBitBuffer.prototype = {

	get : function(index) {
		var bufIndex = Math.floor(index / 8);
		return ( (this.buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
	},

	put : function(num, length) {
		for (var i = 0; i < length; i++) {
			this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
		}
	},

	getLengthInBits : function() {
		return this.length;
	},

	putBit : function(bit) {

		var bufIndex = Math.floor(this.length / 8);
		if (this.buffer.length <= bufIndex) {
			this.buffer.push(0);
		}

		if (bit) {
			this.buffer[bufIndex] |= (0x80 >>> (this.length % 8) );
		}

		this.length++;
	}
};

module.exports = QRBitBuffer;

};
modules["./QRErrorCorrectLevel"] = function(require,module){
module.exports = {
	L : 1,
	M : 0,
	Q : 3,
	H : 2
};

};
modules["./QRMaskPattern"] = function(require,module){
module.exports = {
	PATTERN000 : 0,
	PATTERN001 : 1,
	PATTERN010 : 2,
	PATTERN011 : 3,
	PATTERN100 : 4,
	PATTERN101 : 5,
	PATTERN110 : 6,
	PATTERN111 : 7
};

};
modules["./QRMath"] = function(require,module){
var QRMath = {

	glog : function(n) {

		if (n < 1) {
			throw new Error("glog(" + n + ")");
		}

		return QRMath.LOG_TABLE[n];
	},

	gexp : function(n) {

		while (n < 0) {
			n += 255;
		}

		while (n >= 256) {
			n -= 255;
		}

		return QRMath.EXP_TABLE[n];
	},

	EXP_TABLE : new Array(256),

	LOG_TABLE : new Array(256)

};

for (var i = 0; i < 8; i++) {
	QRMath.EXP_TABLE[i] = 1 << i;
}
for (var i = 8; i < 256; i++) {
	QRMath.EXP_TABLE[i] = QRMath.EXP_TABLE[i - 4]
		^ QRMath.EXP_TABLE[i - 5]
		^ QRMath.EXP_TABLE[i - 6]
		^ QRMath.EXP_TABLE[i - 8];
}
for (var i = 0; i < 255; i++) {
	QRMath.LOG_TABLE[QRMath.EXP_TABLE[i] ] = i;
}

module.exports = QRMath;

};
modules["./QRMode"] = function(require,module){
module.exports = {
    MODE_NUMBER :       1 << 0,
    MODE_ALPHA_NUM :    1 << 1,
    MODE_8BIT_BYTE :    1 << 2,
    MODE_KANJI :        1 << 3
};

};
modules["./QRPolynomial"] = function(require,module){
var QRMath = require('./QRMath');

function QRPolynomial(num, shift) {
	if (num.length === undefined) {
		throw new Error(num.length + "/" + shift);
	}

	var offset = 0;

	while (offset < num.length && num[offset] === 0) {
		offset++;
	}

	this.num = new Array(num.length - offset + shift);
	for (var i = 0; i < num.length - offset; i++) {
		this.num[i] = num[i + offset];
	}
}

QRPolynomial.prototype = {

	get : function(index) {
		return this.num[index];
	},

	getLength : function() {
		return this.num.length;
	},

	multiply : function(e) {

		var num = new Array(this.getLength() + e.getLength() - 1);

		for (var i = 0; i < this.getLength(); i++) {
			for (var j = 0; j < e.getLength(); j++) {
				num[i + j] ^= QRMath.gexp(QRMath.glog(this.get(i) ) + QRMath.glog(e.get(j) ) );
			}
		}

		return new QRPolynomial(num, 0);
	},

	mod : function(e) {

		if (this.getLength() - e.getLength() < 0) {
			return this;
		}

		var ratio = QRMath.glog(this.get(0) ) - QRMath.glog(e.get(0) );

		var num = new Array(this.getLength() );

		for (var i = 0; i < this.getLength(); i++) {
			num[i] = this.get(i);
		}

		for (var x = 0; x < e.getLength(); x++) {
			num[x] ^= QRMath.gexp(QRMath.glog(e.get(x) ) + ratio);
		}

		// recursive call
		return new QRPolynomial(num, 0).mod(e);
	}
};

module.exports = QRPolynomial;

};
modules["./QRRSBlock"] = function(require,module){
var QRErrorCorrectLevel = require('./QRErrorCorrectLevel');

function QRRSBlock(totalCount, dataCount) {
	this.totalCount = totalCount;
	this.dataCount  = dataCount;
}

QRRSBlock.RS_BLOCK_TABLE = [

	// L
	// M
	// Q
	// H

	// 1
	[1, 26, 19],
	[1, 26, 16],
	[1, 26, 13],
	[1, 26, 9],

	// 2
	[1, 44, 34],
	[1, 44, 28],
	[1, 44, 22],
	[1, 44, 16],

	// 3
	[1, 70, 55],
	[1, 70, 44],
	[2, 35, 17],
	[2, 35, 13],

	// 4
	[1, 100, 80],
	[2, 50, 32],
	[2, 50, 24],
	[4, 25, 9],

	// 5
	[1, 134, 108],
	[2, 67, 43],
	[2, 33, 15, 2, 34, 16],
	[2, 33, 11, 2, 34, 12],

	// 6
	[2, 86, 68],
	[4, 43, 27],
	[4, 43, 19],
	[4, 43, 15],

	// 7
	[2, 98, 78],
	[4, 49, 31],
	[2, 32, 14, 4, 33, 15],
	[4, 39, 13, 1, 40, 14],

	// 8
	[2, 121, 97],
	[2, 60, 38, 2, 61, 39],
	[4, 40, 18, 2, 41, 19],
	[4, 40, 14, 2, 41, 15],

	// 9
	[2, 146, 116],
	[3, 58, 36, 2, 59, 37],
	[4, 36, 16, 4, 37, 17],
	[4, 36, 12, 4, 37, 13],

	// 10
	[2, 86, 68, 2, 87, 69],
	[4, 69, 43, 1, 70, 44],
	[6, 43, 19, 2, 44, 20],
	[6, 43, 15, 2, 44, 16],

	// 11
	[4, 101, 81],
	[1, 80, 50, 4, 81, 51],
	[4, 50, 22, 4, 51, 23],
	[3, 36, 12, 8, 37, 13],

	// 12
	[2, 116, 92, 2, 117, 93],
	[6, 58, 36, 2, 59, 37],
	[4, 46, 20, 6, 47, 21],
	[7, 42, 14, 4, 43, 15],

	// 13
	[4, 133, 107],
	[8, 59, 37, 1, 60, 38],
	[8, 44, 20, 4, 45, 21],
	[12, 33, 11, 4, 34, 12],

	// 14
	[3, 145, 115, 1, 146, 116],
	[4, 64, 40, 5, 65, 41],
	[11, 36, 16, 5, 37, 17],
	[11, 36, 12, 5, 37, 13],

	// 15
	[5, 109, 87, 1, 110, 88],
	[5, 65, 41, 5, 66, 42],
	[5, 54, 24, 7, 55, 25],
	[11, 36, 12],

	// 16
	[5, 122, 98, 1, 123, 99],
	[7, 73, 45, 3, 74, 46],
	[15, 43, 19, 2, 44, 20],
	[3, 45, 15, 13, 46, 16],

	// 17
	[1, 135, 107, 5, 136, 108],
	[10, 74, 46, 1, 75, 47],
	[1, 50, 22, 15, 51, 23],
	[2, 42, 14, 17, 43, 15],

	// 18
	[5, 150, 120, 1, 151, 121],
	[9, 69, 43, 4, 70, 44],
	[17, 50, 22, 1, 51, 23],
	[2, 42, 14, 19, 43, 15],

	// 19
	[3, 141, 113, 4, 142, 114],
	[3, 70, 44, 11, 71, 45],
	[17, 47, 21, 4, 48, 22],
	[9, 39, 13, 16, 40, 14],

	// 20
	[3, 135, 107, 5, 136, 108],
	[3, 67, 41, 13, 68, 42],
	[15, 54, 24, 5, 55, 25],
	[15, 43, 15, 10, 44, 16],

	// 21
	[4, 144, 116, 4, 145, 117],
	[17, 68, 42],
	[17, 50, 22, 6, 51, 23],
	[19, 46, 16, 6, 47, 17],

	// 22
	[2, 139, 111, 7, 140, 112],
	[17, 74, 46],
	[7, 54, 24, 16, 55, 25],
	[34, 37, 13],

	// 23
	[4, 151, 121, 5, 152, 122],
	[4, 75, 47, 14, 76, 48],
	[11, 54, 24, 14, 55, 25],
	[16, 45, 15, 14, 46, 16],

	// 24
	[6, 147, 117, 4, 148, 118],
	[6, 73, 45, 14, 74, 46],
	[11, 54, 24, 16, 55, 25],
	[30, 46, 16, 2, 47, 17],

	// 25
	[8, 132, 106, 4, 133, 107],
	[8, 75, 47, 13, 76, 48],
	[7, 54, 24, 22, 55, 25],
	[22, 45, 15, 13, 46, 16],

	// 26
	[10, 142, 114, 2, 143, 115],
	[19, 74, 46, 4, 75, 47],
	[28, 50, 22, 6, 51, 23],
	[33, 46, 16, 4, 47, 17],

	// 27
	[8, 152, 122, 4, 153, 123],
	[22, 73, 45, 3, 74, 46],
	[8, 53, 23, 26, 54, 24],
	[12, 45, 15, 28, 46, 16],

	// 28
	[3, 147, 117, 10, 148, 118],
	[3, 73, 45, 23, 74, 46],
	[4, 54, 24, 31, 55, 25],
	[11, 45, 15, 31, 46, 16],

	// 29
	[7, 146, 116, 7, 147, 117],
	[21, 73, 45, 7, 74, 46],
	[1, 53, 23, 37, 54, 24],
	[19, 45, 15, 26, 46, 16],

	// 30
	[5, 145, 115, 10, 146, 116],
	[19, 75, 47, 10, 76, 48],
	[15, 54, 24, 25, 55, 25],
	[23, 45, 15, 25, 46, 16],

	// 31
	[13, 145, 115, 3, 146, 116],
	[2, 74, 46, 29, 75, 47],
	[42, 54, 24, 1, 55, 25],
	[23, 45, 15, 28, 46, 16],

	// 32
	[17, 145, 115],
	[10, 74, 46, 23, 75, 47],
	[10, 54, 24, 35, 55, 25],
	[19, 45, 15, 35, 46, 16],

	// 33
	[17, 145, 115, 1, 146, 116],
	[14, 74, 46, 21, 75, 47],
	[29, 54, 24, 19, 55, 25],
	[11, 45, 15, 46, 46, 16],

	// 34
	[13, 145, 115, 6, 146, 116],
	[14, 74, 46, 23, 75, 47],
	[44, 54, 24, 7, 55, 25],
	[59, 46, 16, 1, 47, 17],

	// 35
	[12, 151, 121, 7, 152, 122],
	[12, 75, 47, 26, 76, 48],
	[39, 54, 24, 14, 55, 25],
	[22, 45, 15, 41, 46, 16],

	// 36
	[6, 151, 121, 14, 152, 122],
	[6, 75, 47, 34, 76, 48],
	[46, 54, 24, 10, 55, 25],
	[2, 45, 15, 64, 46, 16],

	// 37
	[17, 152, 122, 4, 153, 123],
	[29, 74, 46, 14, 75, 47],
	[49, 54, 24, 10, 55, 25],
	[24, 45, 15, 46, 46, 16],

	// 38
	[4, 152, 122, 18, 153, 123],
	[13, 74, 46, 32, 75, 47],
	[48, 54, 24, 14, 55, 25],
	[42, 45, 15, 32, 46, 16],

	// 39
	[20, 147, 117, 4, 148, 118],
	[40, 75, 47, 7, 76, 48],
	[43, 54, 24, 22, 55, 25],
	[10, 45, 15, 67, 46, 16],

	// 40
	[19, 148, 118, 6, 149, 119],
	[18, 75, 47, 31, 76, 48],
	[34, 54, 24, 34, 55, 25],
	[20, 45, 15, 61, 46, 16]
];

QRRSBlock.getRSBlocks = function(typeNumber, errorCorrectLevel) {

	var rsBlock = QRRSBlock.getRsBlockTable(typeNumber, errorCorrectLevel);

	if (rsBlock === undefined) {
		throw new Error("bad rs block @ typeNumber:" + typeNumber + "/errorCorrectLevel:" + errorCorrectLevel);
	}

	var length = rsBlock.length / 3;

	var list = [];

	for (var i = 0; i < length; i++) {

		var count = rsBlock[i * 3 + 0];
		var totalCount = rsBlock[i * 3 + 1];
		var dataCount  = rsBlock[i * 3 + 2];

		for (var j = 0; j < count; j++) {
			list.push(new QRRSBlock(totalCount, dataCount) );
		}
	}

	return list;
};

QRRSBlock.getRsBlockTable = function(typeNumber, errorCorrectLevel) {

	switch(errorCorrectLevel) {
	case QRErrorCorrectLevel.L :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
	case QRErrorCorrectLevel.M :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
	case QRErrorCorrectLevel.Q :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
	case QRErrorCorrectLevel.H :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
	default :
		return undefined;
	}
};

module.exports = QRRSBlock;

};
modules["./QRUtil"] = function(require,module){
var QRMode = require('./QRMode');
var QRPolynomial = require('./QRPolynomial');
var QRMath = require('./QRMath');
var QRMaskPattern = require('./QRMaskPattern');

var QRUtil = {

    PATTERN_POSITION_TABLE : [
        [],
        [6, 18],
        [6, 22],
        [6, 26],
        [6, 30],
        [6, 34],
        [6, 22, 38],
        [6, 24, 42],
        [6, 26, 46],
        [6, 28, 50],
        [6, 30, 54],
        [6, 32, 58],
        [6, 34, 62],
        [6, 26, 46, 66],
        [6, 26, 48, 70],
        [6, 26, 50, 74],
        [6, 30, 54, 78],
        [6, 30, 56, 82],
        [6, 30, 58, 86],
        [6, 34, 62, 90],
        [6, 28, 50, 72, 94],
        [6, 26, 50, 74, 98],
        [6, 30, 54, 78, 102],
        [6, 28, 54, 80, 106],
        [6, 32, 58, 84, 110],
        [6, 30, 58, 86, 114],
        [6, 34, 62, 90, 118],
        [6, 26, 50, 74, 98, 122],
        [6, 30, 54, 78, 102, 126],
        [6, 26, 52, 78, 104, 130],
        [6, 30, 56, 82, 108, 134],
        [6, 34, 60, 86, 112, 138],
        [6, 30, 58, 86, 114, 142],
        [6, 34, 62, 90, 118, 146],
        [6, 30, 54, 78, 102, 126, 150],
        [6, 24, 50, 76, 102, 128, 154],
        [6, 28, 54, 80, 106, 132, 158],
        [6, 32, 58, 84, 110, 136, 162],
        [6, 26, 54, 82, 110, 138, 166],
        [6, 30, 58, 86, 114, 142, 170]
    ],

    G15 : (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0),
    G18 : (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0),
    G15_MASK : (1 << 14) | (1 << 12) | (1 << 10)    | (1 << 4) | (1 << 1),

    getBCHTypeInfo : function(data) {
        var d = data << 10;
        while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15) >= 0) {
            d ^= (QRUtil.G15 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15) ) );
        }
        return ( (data << 10) | d) ^ QRUtil.G15_MASK;
    },

    getBCHTypeNumber : function(data) {
        var d = data << 12;
        while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18) >= 0) {
            d ^= (QRUtil.G18 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18) ) );
        }
        return (data << 12) | d;
    },

    getBCHDigit : function(data) {

        var digit = 0;

        while (data !== 0) {
            digit++;
            data >>>= 1;
        }

        return digit;
    },

    getPatternPosition : function(typeNumber) {
        return QRUtil.PATTERN_POSITION_TABLE[typeNumber - 1];
    },

    getMask : function(maskPattern, i, j) {

        switch (maskPattern) {

        case QRMaskPattern.PATTERN000 : return (i + j) % 2 === 0;
        case QRMaskPattern.PATTERN001 : return i % 2 === 0;
        case QRMaskPattern.PATTERN010 : return j % 3 === 0;
        case QRMaskPattern.PATTERN011 : return (i + j) % 3 === 0;
        case QRMaskPattern.PATTERN100 : return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 === 0;
        case QRMaskPattern.PATTERN101 : return (i * j) % 2 + (i * j) % 3 === 0;
        case QRMaskPattern.PATTERN110 : return ( (i * j) % 2 + (i * j) % 3) % 2 === 0;
        case QRMaskPattern.PATTERN111 : return ( (i * j) % 3 + (i + j) % 2) % 2 === 0;

        default :
            throw new Error("bad maskPattern:" + maskPattern);
        }
    },

    getErrorCorrectPolynomial : function(errorCorrectLength) {

        var a = new QRPolynomial([1], 0);

        for (var i = 0; i < errorCorrectLength; i++) {
            a = a.multiply(new QRPolynomial([1, QRMath.gexp(i)], 0) );
        }

        return a;
    },

    getLengthInBits : function(mode, type) {

        if (1 <= type && type < 10) {

            // 1 - 9

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 10;
            case QRMode.MODE_ALPHA_NUM  : return 9;
            case QRMode.MODE_8BIT_BYTE  : return 8;
            case QRMode.MODE_KANJI      : return 8;
            default :
                throw new Error("mode:" + mode);
            }

        } else if (type < 27) {

            // 10 - 26

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 12;
            case QRMode.MODE_ALPHA_NUM  : return 11;
            case QRMode.MODE_8BIT_BYTE  : return 16;
            case QRMode.MODE_KANJI      : return 10;
            default :
                throw new Error("mode:" + mode);
            }

        } else if (type < 41) {

            // 27 - 40

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 14;
            case QRMode.MODE_ALPHA_NUM  : return 13;
            case QRMode.MODE_8BIT_BYTE  : return 16;
            case QRMode.MODE_KANJI      : return 12;
            default :
                throw new Error("mode:" + mode);
            }

        } else {
            throw new Error("type:" + type);
        }
    },

    getLostPoint : function(qrCode) {

        var moduleCount = qrCode.getModuleCount();
        var lostPoint = 0;
        var row = 0;
        var col = 0;


        // LEVEL1

        for (row = 0; row < moduleCount; row++) {

            for (col = 0; col < moduleCount; col++) {

                var sameCount = 0;
                var dark = qrCode.isDark(row, col);

                for (var r = -1; r <= 1; r++) {

                    if (row + r < 0 || moduleCount <= row + r) {
                        continue;
                    }

                    for (var c = -1; c <= 1; c++) {

                        if (col + c < 0 || moduleCount <= col + c) {
                            continue;
                        }

                        if (r === 0 && c === 0) {
                            continue;
                        }

                        if (dark === qrCode.isDark(row + r, col + c) ) {
                            sameCount++;
                        }
                    }
                }

                if (sameCount > 5) {
                    lostPoint += (3 + sameCount - 5);
                }
            }
        }

        // LEVEL2

        for (row = 0; row < moduleCount - 1; row++) {
            for (col = 0; col < moduleCount - 1; col++) {
                var count = 0;
                if (qrCode.isDark(row,     col    ) ) count++;
                if (qrCode.isDark(row + 1, col    ) ) count++;
                if (qrCode.isDark(row,     col + 1) ) count++;
                if (qrCode.isDark(row + 1, col + 1) ) count++;
                if (count === 0 || count === 4) {
                    lostPoint += 3;
                }
            }
        }

        // LEVEL3

        for (row = 0; row < moduleCount; row++) {
            for (col = 0; col < moduleCount - 6; col++) {
                if (qrCode.isDark(row, col) &&
                        !qrCode.isDark(row, col + 1) &&
                         qrCode.isDark(row, col + 2) &&
                         qrCode.isDark(row, col + 3) &&
                         qrCode.isDark(row, col + 4) &&
                        !qrCode.isDark(row, col + 5) &&
                         qrCode.isDark(row, col + 6) ) {
                    lostPoint += 40;
                }
            }
        }

        for (col = 0; col < moduleCount; col++) {
            for (row = 0; row < moduleCount - 6; row++) {
                if (qrCode.isDark(row, col) &&
                        !qrCode.isDark(row + 1, col) &&
                         qrCode.isDark(row + 2, col) &&
                         qrCode.isDark(row + 3, col) &&
                         qrCode.isDark(row + 4, col) &&
                        !qrCode.isDark(row + 5, col) &&
                         qrCode.isDark(row + 6, col) ) {
                    lostPoint += 40;
                }
            }
        }

        // LEVEL4

        var darkCount = 0;

        for (col = 0; col < moduleCount; col++) {
            for (row = 0; row < moduleCount; row++) {
                if (qrCode.isDark(row, col) ) {
                    darkCount++;
                }
            }
        }

        var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
        lostPoint += ratio * 10;

        return lostPoint;
    }

};

module.exports = QRUtil;

};
modules["./vendor/QRCode"] = function(require,module){
//---------------------------------------------------------------------
// QRCode for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//   http://www.opensource.org/licenses/mit-license.php
//
// The word "QR Code" is registered trademark of
// DENSO WAVE INCORPORATED
//   http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------
// Modified to work in node for this project (and some refactoring)
//---------------------------------------------------------------------

var QR8bitByte = require('./QR8bitByte');
var QRUtil = require('./QRUtil');
var QRPolynomial = require('./QRPolynomial');
var QRRSBlock = require('./QRRSBlock');
var QRBitBuffer = require('./QRBitBuffer');

function QRCode(typeNumber, errorCorrectLevel) {
	this.typeNumber = typeNumber;
	this.errorCorrectLevel = errorCorrectLevel;
	this.modules = null;
	this.moduleCount = 0;
	this.dataCache = null;
	this.dataList = [];
}

QRCode.prototype = {

	addData : function(data) {
		var newData = new QR8bitByte(data);
		this.dataList.push(newData);
		this.dataCache = null;
	},

	isDark : function(row, col) {
		if (row < 0 || this.moduleCount <= row || col < 0 || this.moduleCount <= col) {
			throw new Error(row + "," + col);
		}
		return this.modules[row][col];
	},

	getModuleCount : function() {
		return this.moduleCount;
	},

	make : function() {
		// Calculate automatically typeNumber if provided is < 1
		if (this.typeNumber < 1 ){
			var typeNumber = 1;
			for (typeNumber = 1; typeNumber < 40; typeNumber++) {
				var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, this.errorCorrectLevel);

				var buffer = new QRBitBuffer();
				var totalDataCount = 0;
				for (var i = 0; i < rsBlocks.length; i++) {
					totalDataCount += rsBlocks[i].dataCount;
				}

				for (var x = 0; x < this.dataList.length; x++) {
					var data = this.dataList[x];
					buffer.put(data.mode, 4);
					buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber) );
					data.write(buffer);
				}
				if (buffer.getLengthInBits() <= totalDataCount * 8)
					break;
			}
			this.typeNumber = typeNumber;
		}
		this.makeImpl(false, this.getBestMaskPattern() );
	},

	makeImpl : function(test, maskPattern) {

		this.moduleCount = this.typeNumber * 4 + 17;
		this.modules = new Array(this.moduleCount);

		for (var row = 0; row < this.moduleCount; row++) {

			this.modules[row] = new Array(this.moduleCount);

			for (var col = 0; col < this.moduleCount; col++) {
				this.modules[row][col] = null;//(col + row) % 3;
			}
		}

		this.setupPositionProbePattern(0, 0);
		this.setupPositionProbePattern(this.moduleCount - 7, 0);
		this.setupPositionProbePattern(0, this.moduleCount - 7);
		this.setupPositionAdjustPattern();
		this.setupTimingPattern();
		this.setupTypeInfo(test, maskPattern);

		if (this.typeNumber >= 7) {
			this.setupTypeNumber(test);
		}

		if (this.dataCache === null) {
			this.dataCache = QRCode.createData(this.typeNumber, this.errorCorrectLevel, this.dataList);
		}

		this.mapData(this.dataCache, maskPattern);
	},

	setupPositionProbePattern : function(row, col)  {

		for (var r = -1; r <= 7; r++) {

			if (row + r <= -1 || this.moduleCount <= row + r) continue;

			for (var c = -1; c <= 7; c++) {

				if (col + c <= -1 || this.moduleCount <= col + c) continue;

				if ( (0 <= r && r <= 6 && (c === 0 || c === 6) ) ||
                     (0 <= c && c <= 6 && (r === 0 || r === 6) ) ||
                     (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
					this.modules[row + r][col + c] = true;
				} else {
					this.modules[row + r][col + c] = false;
				}
			}
		}
	},

	getBestMaskPattern : function() {

		var minLostPoint = 0;
		var pattern = 0;

		for (var i = 0; i < 8; i++) {

			this.makeImpl(true, i);

			var lostPoint = QRUtil.getLostPoint(this);

			if (i === 0 || minLostPoint >  lostPoint) {
				minLostPoint = lostPoint;
				pattern = i;
			}
		}

		return pattern;
	},

	createMovieClip : function(target_mc, instance_name, depth) {

		var qr_mc = target_mc.createEmptyMovieClip(instance_name, depth);
		var cs = 1;

		this.make();

		for (var row = 0; row < this.modules.length; row++) {

			var y = row * cs;

			for (var col = 0; col < this.modules[row].length; col++) {

				var x = col * cs;
				var dark = this.modules[row][col];

				if (dark) {
					qr_mc.beginFill(0, 100);
					qr_mc.moveTo(x, y);
					qr_mc.lineTo(x + cs, y);
					qr_mc.lineTo(x + cs, y + cs);
					qr_mc.lineTo(x, y + cs);
					qr_mc.endFill();
				}
			}
		}

		return qr_mc;
	},

	setupTimingPattern : function() {

		for (var r = 8; r < this.moduleCount - 8; r++) {
			if (this.modules[r][6] !== null) {
				continue;
			}
			this.modules[r][6] = (r % 2 === 0);
		}

		for (var c = 8; c < this.moduleCount - 8; c++) {
			if (this.modules[6][c] !== null) {
				continue;
			}
			this.modules[6][c] = (c % 2 === 0);
		}
	},

	setupPositionAdjustPattern : function() {

		var pos = QRUtil.getPatternPosition(this.typeNumber);

		for (var i = 0; i < pos.length; i++) {

			for (var j = 0; j < pos.length; j++) {

				var row = pos[i];
				var col = pos[j];

				if (this.modules[row][col] !== null) {
					continue;
				}

				for (var r = -2; r <= 2; r++) {

					for (var c = -2; c <= 2; c++) {

						if (Math.abs(r) === 2 ||
                            Math.abs(c) === 2 ||
                            (r === 0 && c === 0) ) {
							this.modules[row + r][col + c] = true;
						} else {
							this.modules[row + r][col + c] = false;
						}
					}
				}
			}
		}
	},

	setupTypeNumber : function(test) {

		var bits = QRUtil.getBCHTypeNumber(this.typeNumber);
        var mod;

		for (var i = 0; i < 18; i++) {
			mod = (!test && ( (bits >> i) & 1) === 1);
			this.modules[Math.floor(i / 3)][i % 3 + this.moduleCount - 8 - 3] = mod;
		}

		for (var x = 0; x < 18; x++) {
			mod = (!test && ( (bits >> x) & 1) === 1);
			this.modules[x % 3 + this.moduleCount - 8 - 3][Math.floor(x / 3)] = mod;
		}
	},

	setupTypeInfo : function(test, maskPattern) {

		var data = (this.errorCorrectLevel << 3) | maskPattern;
		var bits = QRUtil.getBCHTypeInfo(data);
        var mod;

		// vertical
		for (var v = 0; v < 15; v++) {

			mod = (!test && ( (bits >> v) & 1) === 1);

			if (v < 6) {
				this.modules[v][8] = mod;
			} else if (v < 8) {
				this.modules[v + 1][8] = mod;
			} else {
				this.modules[this.moduleCount - 15 + v][8] = mod;
			}
		}

		// horizontal
		for (var h = 0; h < 15; h++) {

			mod = (!test && ( (bits >> h) & 1) === 1);

			if (h < 8) {
				this.modules[8][this.moduleCount - h - 1] = mod;
			} else if (h < 9) {
				this.modules[8][15 - h - 1 + 1] = mod;
			} else {
				this.modules[8][15 - h - 1] = mod;
			}
		}

		// fixed module
		this.modules[this.moduleCount - 8][8] = (!test);

	},

	mapData : function(data, maskPattern) {

		var inc = -1;
		var row = this.moduleCount - 1;
		var bitIndex = 7;
		var byteIndex = 0;

		for (var col = this.moduleCount - 1; col > 0; col -= 2) {

			if (col === 6) col--;

			while (true) {

				for (var c = 0; c < 2; c++) {

					if (this.modules[row][col - c] === null) {

						var dark = false;

						if (byteIndex < data.length) {
							dark = ( ( (data[byteIndex] >>> bitIndex) & 1) === 1);
						}

						var mask = QRUtil.getMask(maskPattern, row, col - c);

						if (mask) {
							dark = !dark;
						}

						this.modules[row][col - c] = dark;
						bitIndex--;

						if (bitIndex === -1) {
							byteIndex++;
							bitIndex = 7;
						}
					}
				}

				row += inc;

				if (row < 0 || this.moduleCount <= row) {
					row -= inc;
					inc = -inc;
					break;
				}
			}
		}

	}

};

QRCode.PAD0 = 0xEC;
QRCode.PAD1 = 0x11;

QRCode.createData = function(typeNumber, errorCorrectLevel, dataList) {

	var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectLevel);

	var buffer = new QRBitBuffer();

	for (var i = 0; i < dataList.length; i++) {
		var data = dataList[i];
		buffer.put(data.mode, 4);
		buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber) );
		data.write(buffer);
	}

	// calc num max data.
	var totalDataCount = 0;
	for (var x = 0; x < rsBlocks.length; x++) {
		totalDataCount += rsBlocks[x].dataCount;
	}

	if (buffer.getLengthInBits() > totalDataCount * 8) {
		throw new Error("code length overflow. (" +
            buffer.getLengthInBits() +
            ">" +
            totalDataCount * 8 +
            ")");
	}

	// end code
	if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
		buffer.put(0, 4);
	}

	// padding
	while (buffer.getLengthInBits() % 8 !== 0) {
		buffer.putBit(false);
	}

	// padding
	while (true) {

		if (buffer.getLengthInBits() >= totalDataCount * 8) {
			break;
		}
		buffer.put(QRCode.PAD0, 8);

		if (buffer.getLengthInBits() >= totalDataCount * 8) {
			break;
		}
		buffer.put(QRCode.PAD1, 8);
	}

	return QRCode.createBytes(buffer, rsBlocks);
};

QRCode.createBytes = function(buffer, rsBlocks) {

	var offset = 0;

	var maxDcCount = 0;
	var maxEcCount = 0;

	var dcdata = new Array(rsBlocks.length);
	var ecdata = new Array(rsBlocks.length);

	for (var r = 0; r < rsBlocks.length; r++) {

		var dcCount = rsBlocks[r].dataCount;
		var ecCount = rsBlocks[r].totalCount - dcCount;

		maxDcCount = Math.max(maxDcCount, dcCount);
		maxEcCount = Math.max(maxEcCount, ecCount);

		dcdata[r] = new Array(dcCount);

		for (var i = 0; i < dcdata[r].length; i++) {
			dcdata[r][i] = 0xff & buffer.buffer[i + offset];
		}
		offset += dcCount;

		var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
		var rawPoly = new QRPolynomial(dcdata[r], rsPoly.getLength() - 1);

		var modPoly = rawPoly.mod(rsPoly);
		ecdata[r] = new Array(rsPoly.getLength() - 1);
		for (var x = 0; x < ecdata[r].length; x++) {
            var modIndex = x + modPoly.getLength() - ecdata[r].length;
			ecdata[r][x] = (modIndex >= 0)? modPoly.get(modIndex) : 0;
		}

	}

	var totalCodeCount = 0;
	for (var y = 0; y < rsBlocks.length; y++) {
		totalCodeCount += rsBlocks[y].totalCount;
	}

	var data = new Array(totalCodeCount);
	var index = 0;

	for (var z = 0; z < maxDcCount; z++) {
		for (var s = 0; s < rsBlocks.length; s++) {
			if (z < dcdata[s].length) {
				data[index++] = dcdata[s][z];
			}
		}
	}

	for (var xx = 0; xx < maxEcCount; xx++) {
		for (var t = 0; t < rsBlocks.length; t++) {
			if (xx < ecdata[t].length) {
				data[index++] = ecdata[t][xx];
			}
		}
	}

	return data;

};

module.exports = QRCode;

};
modules["./public/data"] = function(require,module){
'use strict';
const ROLES=[
  {name:'公爵',en:'DUKE',color:'#edbd60',skill:'征税 +3',block:'阻止外援'},
  {name:'刺客',en:'ASSASSIN',color:'#ff674d',skill:'花 3 金刺杀',block:'迫使目标失去影响力'},
  {name:'队长',en:'CAPTAIN',color:'#66aef1',skill:'窃取至多 2 金',block:'阻止窃取'},
  {name:'大使',en:'AMBASSADOR',color:'#58ceae',skill:'抽 2 张再还 2 张',block:'阻止窃取'},
  {name:'伯爵夫人',en:'CONTESSA',color:'#d593f4',skill:'防御角色',block:'阻止刺杀'},
  {name:'审判官',en:'INQUISITOR',color:'#83e1f2',skill:'换 1 张或审查',block:'阻止窃取'}
];
const SIDES=['保皇派','改革派'];
const MAX_PLAYERS=10;
const copiesFor=n=>n<=6?3:n<=8?4:5;
const rolesFor=variants=>[0,1,2,variants.inquisitor?5:3,4];
const BASIC={
  income:{name:'收入',detail:'从国库拿 1 金',amount:'+1',icon:'coin'},
  aid:{name:'外援',detail:'公爵可阻止',amount:'+2',icon:'aid',blocks:[0]},
  coup:{name:'政变',detail:'必定移除 1 点影响力',amount:'−7',cost:7,target:true,icon:'coup'},
  tax:{name:'征税',detail:'从国库拿 3 金',amount:'+3',role:0},
  kill:{name:'刺杀',detail:'伯爵夫人可阻止',amount:'−3',role:1,cost:3,target:true,blocks:[4]},
  steal:{name:'窃取',detail:'队长或大使可阻止',amount:'≤2',role:2,target:true,blocks:[2,3]},
  swap:{name:'换牌',detail:'从宫廷抽 2 张再还 2 张',amount:'⇄',role:3,draw:2}
};
const INQUISITOR={
  steal:{...BASIC.steal,detail:'队长或审判官可阻止',blocks:[2,5]},
  swap:{...BASIC.swap,detail:'从宫廷抽 1 张再还 1 张',role:5,draw:1},
  examine:{name:'审查',detail:'私看对方选的一张暗牌，可以要求其换牌。',amount:'',role:5,target:true}
};
const FACTIONS={
  convert:{name:'转派',detail:'自己换阵营',amount:'−1',cost:1,icon:'swap'},
  convertOther:{name:'策反',detail:'他人换阵营',amount:'−2',cost:2,icon:'group',target:true},
  embezzle:{name:'侵吞公款',detail:'声明没有公爵',amount:'',icon:'aid',negative:true}
};
const movesFor=v=>({...BASIC,...(v.inquisitor&&INQUISITOR),...(v.factions&&FACTIONS)});
if(typeof module!=='undefined')module.exports={ROLES,SIDES,MAX_PLAYERS,copiesFor,rolesFor,movesFor};

};
modules["./game"] = function(require,module){
'use strict';
const {randomInt}=require('node:crypto');
const {ROLES,SIDES,MAX_PLAYERS,copiesFor,rolesFor,movesFor}=require('./public/data');
function check(ok,msg='操作已过期，请按当前提示重新选择'){if(!ok)throw Error(msg)}
const choose=xs=>xs[randomInt(xs.length)];
function shuffle(xs){
  for(let i=xs.length-1;i>0;i--){
    const j=randomInt(i+1);
    [xs[i],xs[j]]=[xs[j],xs[i]];
  }
  return xs;
}
const player=(g,id)=>g.players.find(p=>p.id===id);
const alive=p=>p.hand.some(r=>r!==null);
const survivors=g=>g.players.filter(alive);
const others=(g,p)=>survivors(g).filter(q=>p!==q);
const treasury=g=>50-g.reserve-g.players.reduce((n,p)=>n+p.coins,0);
// Allegiances restrict attacks and blocking aid, never challenges or conversions.
function opponents(g,p){
  const all=others(g,p);
  if(!g.variants.factions)return all;
  const rivals=all.filter(q=>q.side!==p.side);
  return rivals.length?rivals:all;
}
const handSlots=p=>p.hand.flatMap((r,i)=>r===null?[]:[i]);
const has=(p,r)=>p.hand.includes(r);
function log(g,text){
  g.log.unshift({turn:g.round,text});
  if(g.log.length>100)g.log.pop();
}
function stage(g,phase,waiting){
  g.serial=(g.serial||0)+1;
  g.phase=phase;
  g.wait=waiting.map(p=>p.id);
}
function reset(g){
  Object.assign(g,{round:0,current:null,log:[],deck:[],extra:[],discard:[],pending:null,
    dispute:null,loss:null,winner:null,reserve:0,examinedSlot:null});
  for(const p of g.players){
    p.hand=[];p.shown=[];delete p.pick;delete p.side;
  }
  stage(g,'lobby',[]);
}
function start(g){
  const n=g.players.length;
  check(n>=2&&n<=MAX_PLAYERS,'需要 2 至 10 名玩家');
  reset(g);
  g.roles=rolesFor(g.variants);
  g.moves=movesFor(g.variants);
  if(n!==2)g.variants.draft=false;
  g.current=player(g,g.lastWinner)?.id||g.players[0].id;
  for(const p of g.players)p.coins=n===2&&p.id===g.current?1:2;
  if(g.variants.draft){
    g.deck=shuffle([...g.roles]);
    log(g,'双人选牌 · 各自秘密保留一个角色');
    stage(g,'draft',g.players);
  }else{
    g.deck=shuffle(Array(copiesFor(n)).fill(g.roles).flat());
    for(const p of g.players)p.hand=g.deck.splice(-2);
    log(g,"发牌完成，"+player(g,g.current).name+" 先手");
    begin(g);
  }
}
function begin(g){
  if(g.variants.factions)stage(g,'allegiance',[player(g,g.current)]);
  else turn(g);
}
function assignSides(g,side){
  const first=g.players.findIndex(p=>p.id===g.current),n=g.players.length;
  for(let i=0;i<n;i++)g.players[(first+i)%n].side=(side+i)%2;
  log(g,g.players[first].name+' 选择'+SIDES[side]+'，其余按座次交替分派');
  turn(g);
}
function turn(g){
  g.round++;
  g.pending=g.dispute=g.loss=null;
  stage(g,'turn',[player(g,g.current)]);
}
function finish(g){
  g.pending=g.dispute=g.loss=null;
  const remain=survivors(g);
  if(remain.length===1){
    const winner=remain[0];
    g.winner=g.lastWinner=winner.id;
    log(g,winner.name+' 成为唯一幸存者');
    stage(g,'over',[]);
    return;
  }
  const n=g.players.length;
  let i=g.players.findIndex(p=>p.id===g.current);
  do{i=(i+1)%n}while(!alive(g.players[i]));
  g.current=g.players[i].id;
  turn(g);
}
function declare(g,p,a){
  const move=g.moves[a.key], target=player(g,a.target);
  g.pending={key:a.key,target:target?.id,blocker:null,blockRole:null};
  p.coins-=move.cost||0;
  if(a.key==='convert'||a.key==='convertOther'){
    const subject=target||p;
    g.reserve+=move.cost;
    subject.side=1-subject.side;
    log(g,p.name+' 向公款池支付 '+move.cost+' 金，'+subject.name+' 转为'+SIDES[subject.side]);
    return finish(g);
  }
  if(move.negative){
    log(g,p.name+' 声明没有公爵，尝试侵吞公款 '+g.reserve+' 金');
    return stage(g,'challenge',others(g,p));
  }
  log(g,p.name+(move.role!=null?' 声称是'+ROLES[move.role].name:'')+
    (target?'，对 '+target.name+' 发动':'，选择')+move.name+(move.cost?'（支付 '+move.cost+' 金）':''));
  if(move.role!=null)stage(g,'challenge',others(g,p));
  else defend(g);
}
// A claim is challenged first. Only afterwards can a legal blocker intervene.
function defend(g){
  g.dispute=null;
  const {key,target}=g.pending;
  if(!g.moves[key].blocks)return resolve(g);
  const eligible=target?[player(g,target)].filter(alive):opponents(g,player(g,g.current));
  if(!eligible.length)return resolve(g);
  stage(g,'block',eligible);
}
function blocked(g){
  log(g,player(g,g.pending.blocker).name+' 阻止了'+g.moves[g.pending.key].name);
  finish(g);
}
function steal(g,p,t){
  const amount=Math.min(t.coins,2);
  t.coins-=amount;p.coins+=amount;
  log(g,p.name+' 从 '+t.name+' 处拿走 '+amount+' 金');
}
function resolve(g){
  g.dispute=null;
  const p=player(g,g.current),{key,target}=g.pending,t=player(g,target);
  if(t&&!alive(t))return finish(g);
  if(key==='examine')return stage(g,'offer',[t]);
  if(key==='embezzle'){
    p.coins+=g.reserve;
    log(g,p.name+' 拿走公款池中的 '+g.reserve+' 金');
    g.reserve=0;
    return finish(g);
  }
  if(key==='swap'){
    g.extra=g.deck.splice(-g.moves.swap.draw);
    stage(g,'exchange',[p]);
    return;
  }
  if(key==='kill'||key==='coup')return lose(g,t,'end',g.moves[key].name);
  if(key==='steal')steal(g,p,t);
  else{
    const n=Math.min(treasury(g),{income:1,aid:2,tax:3}[key]);
    p.coins+=n;
    log(g,p.name+' 获得 '+n+' 金');
  }
  finish(g);
}
function dispute(g,p){
  const {blocker,blockRole,key}=g.pending;
  const claim=player(g,blocker||g.current);
  g.dispute={claim:claim.id,role:blockRole??g.moves[key].role,challenger:p.id};
  log(g,p.name+' 质疑 '+claim.name+(key==='embezzle'?'，认为其持有公爵':' 的'+ROLES[g.dispute.role].name+'身份'));
  stage(g,'proof',[claim]);
}
function proof(g,p,show){
  const {role,challenger}=g.dispute,q=player(g,challenger);
  const {blocker,key}=g.pending;
  if(key==='embezzle'){
    // Keep the reserve untouched until the negative claim is settled.
    if(!show){
      log(g,p.name+' 放弃证明，公款仍归公款池');
      return lose(g,p,'end','侵吞公款被质疑成功');
    }
    check(!has(p,0));
    const slots=handSlots(p);
    log(g,p.name+' 出示'+slots.map(i=>ROLES[p.hand[i]].name).join('、')+'，证明没有公爵，全部洗回并补牌');
    g.deck.push(...slots.map(i=>p.hand[i]));
    shuffle(g.deck);
    for(const i of slots)p.hand[i]=g.deck.pop();
    return lose(g,q,'resolve','质疑失败');
  }
  if(show){
    const i=p.hand.indexOf(role);
    check(i>=0);
    g.deck.push(role);
    p.hand[i]=shuffle(g.deck).pop();
    log(g,p.name+' 亮出'+ROLES[role].name+'，洗回宫廷并补牌');
    return lose(g,q,blocker?'blocked':'defend','质疑失败');
  }
  log(g,p.name+' 未能证明身份');
  if(!blocker&&g.moves[key].cost){
    p.coins+=g.moves[key].cost;
    log(g,'行动取消，退还 '+g.moves[key].cost+' 金');
  }
  lose(g,p,blocker?'resolve':'end','身份被质疑成功');
}
function lose(g,p,next,reason){
  g.loss={id:p.id,next,reason};
  stage(g,'loss',[p]);
}
function reveal(g,p,slot){
  const role=p.hand[slot],{next}=g.loss;
  p.shown.push(role);p.hand[slot]=null;
  log(g,p.name+' 失去影响力，翻开'+ROLES[role].name);
  g.loss=null;g.dispute=null;
  if(!alive(p)){
    // Rulebook p. 6: a failed defence against theft still pays the Captain
    // before any leftover coins go back to the Treasury.
    if(g.pending.key==='steal'&&g.pending.target===p.id&&['resolve','defend'].includes(next)){
      steal(g,player(g,g.current),p);
    }
    p.coins=0;
    log(g,p.name+' 被放逐，余款归还国库');
    if(survivors(g).length===1){
      if(next==='resolve'&&g.pending.key==='embezzle')return resolve(g);
      return finish(g);
    }
  }
  if(next==='defend')return defend(g);
  if(next==='blocked')return blocked(g);
  if(next==='resolve')return resolve(g);
  finish(g);
}
function pool(g,p){return [...p.hand.filter(x=>x!==null),...g.extra]}
function exchange(g,p,keep){
  const cards=pool(g,p), slots=handSlots(p);
  slots.forEach((i,j)=>p.hand[i]=cards[keep[j]]);
  g.deck.push(...cards.filter((_,i)=>!keep.includes(i)));
  shuffle(g.deck);g.extra=[];
  log(g,p.name+' 换牌完成，归还 '+g.moves.swap.draw+' 张牌');
  finish(g);
}
function examine(g,replace){
  const t=player(g,g.pending.target),slot=g.examinedSlot;
  if(replace){
    // Draw before returning the offered card. Do not publish either identity.
    const old=t.hand[slot];
    t.hand[slot]=g.deck.pop();
    g.deck.push(old);
    shuffle(g.deck);
  }
  log(g,'审查结束，'+t.name+(replace?' 从宫廷换了 1 张暗牌':' 保留原牌'));
  g.examinedSlot=null;
  finish(g);
}
const needs=(g,p)=>g.wait?.includes(p.id);
function options(g,p){
  if(!needs(g,p))return [];
  switch(g.phase){
    case 'draft':return g.roles.map(role=>({type:'pick',role}));
    case 'allegiance':return SIDES.map((_,side)=>({type:'side',side}));
    case 'turn':return Object.entries(g.moves).flatMap(([key,m])=>{
      if(p.coins<(m.cost||0)||p.coins>=10&&key!=='coup')return [];
      if(m.negative&&!g.reserve)return [];
      // A declaration is never conditioned on actually holding the role.
      if(!m.target)return [{type:'move',key}];
      const targets=key==='convertOther'?others(g,p):opponents(g,p);
      return targets.filter(q=>key!=='steal'||q.coins>0).map(q=>({type:'move',key,target:q.id}));
    });
    case 'challenge':case 'challengeBlock':return [{type:'pass'},{type:'challenge'}];
    case 'block':return [{type:'pass'},...g.moves[g.pending.key].blocks.map(role=>({type:'block',role}))];
    case 'proof':{
      const canShow=g.pending.key==='embezzle'?!has(p,0):has(p,g.dispute.role);
      return [...(canShow?[{type:'show'}]:[]),{type:'concede'}];
    }
    case 'offer':return handSlots(p).map(slot=>({type:'offer',slot}));
    case 'inspect':return [{type:'return'},{type:'replace'}];
    case 'loss':return handSlots(p).map(slot=>({type:'lose',slot}));
    case 'exchange':{
      const n=handSlots(p).length,total=n+g.extra.length;
      const result=[];
      for(let i=0;i<total;i++){
        if(n===1)result.push({type:'keep',keep:[i]});
        else for(let j=i+1;j<total;j++)result.push({type:'keep',keep:[i,j]});
      }
      return result;
    }
    default:return [];
  }
}
function act(g,p,a){
  check(a.type==='answer'&&g.serial===a.serial&&Number.isInteger(a.index));
  const option=options(g,p)[a.index];
  check(option,'当前不能这样操作');
  const remaining=()=>{g.wait=g.wait.filter(id=>id!==p.id);return g.wait.length};
  switch(option.type){
    case 'pick':
      p.pick=option.role;
      if(!remaining()){
        for(const q of g.players){
          q.hand=[q.pick,g.deck.pop()];
          g.discard.push(...g.roles.filter(r=>r!==q.pick));
          delete q.pick;
        }
        log(g,'选牌完成，每人再获得 1 张随机牌');
        begin(g);
      }
      break;
    case 'side':assignSides(g,option.side);break;
    case 'move':declare(g,p,option);break;
    case 'pass':
      if(!remaining()){
        if(g.phase==='challenge')defend(g);
        else if(g.phase==='challengeBlock')blocked(g);
        else resolve(g);
      }
      break;
    case 'challenge':dispute(g,p);break;
    case 'block':
      g.pending.blocker=p.id;g.pending.blockRole=option.role;
      log(g,p.name+' 声称是'+ROLES[option.role].name+'，尝试阻止'+g.moves[g.pending.key].name);
      stage(g,'challengeBlock',others(g,p));break;
    case 'show':case 'concede':proof(g,p,option.type==='show');break;
    case 'lose':reveal(g,p,option.slot);break;
    case 'keep':exchange(g,p,option.keep);break;
    case 'offer':
      g.examinedSlot=option.slot;
      stage(g,'inspect',[player(g,g.current)]);
      break;
    case 'return':case 'replace':examine(g,option.type==='replace');break;
  }
}
function view(g,p){
  const lobby=g.phase==='lobby';
  return {code:g.code,rev:g.rev,me:p.id,host:g.host,phase:g.phase,serial:g.serial||0,
    variants:{...g.variants},winner:g.winner,first:player(g,g.lastWinner)?.id||g.players[0]?.id,
    players:g.players.map(q=>({id:q.id,name:q.name,online:q.online,bot:q.bot,
      ...(lobby?{}:{coins:q.coins,count:handSlots(q).length,shown:[...q.shown],side:q.side})})),
    ...lobby?{}:{current:g.current,round:g.round,stock:g.deck.length,treasury:treasury(g),reserve:g.reserve,
      pending:g.pending&&{...g.pending},dispute:g.dispute&&{...g.dispute},
      reason:g.loss?.reason,wait:[...g.wait],log:[...g.log],actions:options(g,p),
      hand:[...p.hand],pick:p.pick,
      ...(g.phase==='inspect'&&g.current===p.id?{examined:player(g,g.pending.target).hand[g.examinedSlot]}:{}),
      pool:g.phase==='exchange'&&g.current===p.id?pool(g,p):undefined}};
}
// Bots reason from their own cards, revealed cards and the public claim only.
function plan(g,p){
  const list=options(g,p), find=(type)=>list.find(x=>x.type===type);
  let pick=choose(list);
  const chance=n=>randomInt(100)<n;
  const value=r=>[6,4,5,2,4,3][r];
  if(g.phase==='turn'){
    const by=key=>list.filter(x=>x.key===key);
    const bestTarget=key=>by(key).sort((a,b)=>{
      const threat=q=>handSlots(q).length*6+q.coins;
      return threat(player(g,b.target))-threat(player(g,a.target));
    })[0];
    if(p.coins>=7)pick=bestTarget('coup');
    else if(by('embezzle').length&&g.reserve>=2&&(!has(p,0)||chance(12)))pick=by('embezzle')[0];
    else if(by('kill').length&&(has(p,1)||chance(treasury(g)?18:60)))pick=bestTarget('kill');
    else if(by('convert').length&&chance(5))pick=by('convert')[0];
    else if(by('convertOther').length&&chance(4))pick=bestTarget('convertOther');
    else if(has(p,5)&&chance(15))pick=bestTarget('examine');
    else if(by('steal').length&&(has(p,2)||chance(13)))pick=bestTarget('steal');
    else if(has(p,0)||chance(42))pick=by('tax')[0];
    else if(has(p,g.moves.swap.role)&&chance(25))pick=by('swap')[0];
    else pick=by(chance(36)?'aid':'income')[0];
  }else if(g.phase==='proof')pick=find('show')||find('concede');
  else if(g.phase==='block'){
    pick=list.find(x=>x.type==='block'&&has(p,x.role))||
      (chance(g.pending.key==='kill'?52:13)?choose(list.slice(1)):find('pass'));
  }else if(g.phase.startsWith('challenge')){
    const {key,blockRole,target}=g.pending;
    const r=blockRole??g.moves[key].role;
    const known=[...p.hand,...g.players.flatMap(q=>q.shown)].filter(x=>x===r).length;
    pick=find(known>=copiesFor(g.players.length)||chance(target===p.id&&key==='kill'&&!has(p,4)?29:9)?'challenge':'pass');
  }else if(g.phase==='inspect'){
    pick=find(value(view(g,p).examined)>=4?'replace':'return');
  }else if(g.phase==='loss')pick=list.sort((a,b)=>value(p.hand[a.slot])-value(p.hand[b.slot]))[0];
  else if(g.phase==='exchange'){
    const cards=pool(g,p),score=x=>[...new Set(x.keep.map(i=>cards[i]))].reduce((n,r)=>n+value(r),0);
    pick=list.sort((a,b)=>score(b)-score(a))[0];
  }
  return {type:'answer',index:options(g,p).findIndex(o=>JSON.stringify(o)===JSON.stringify(pick))};
}
module.exports={check,start,reset,act,view,options,needs,choose,plan};

};
modules["./rooms"] = function(require,module){
'use strict';
const {randomInt,randomUUID}=require('node:crypto');
const QRCode=require('./vendor/QRCode');
const {MAX_PLAYERS}=require('./public/data');
const {start,reset,act,view,check,plan,needs,choose}=require('./game');
const rooms=new Map();
const botNames='赤狐 暗鸦 银蛇 黑桃 钟摆 雾灯 红隼 夜鹰 白鲸 黑猫 金雀 灰狼'.split(' ');
function add(g,name,bot=false) {
  check(g.phase==='lobby','对局已开始，请等待下一局');
  check(g.players.length<MAX_PLAYERS,'房间已满');
  check(typeof name==='string' && name.trim() && [...name.trim()].length<=10 && !/[\p{Cc}\p{Cf}]/u.test(name),'昵称需为 1～10 个可见字符');
  check(!g.players.some(p=>p.name===name.trim()),'昵称已被使用，换一个试试');
  const p={name:name.trim(),id:randomUUID(),token:bot?null:randomUUID(),bot,online:true,seen:Date.now()};
  g.players.push(p);
  if(g.players.length>2)g.variants.draft=false;
  g.host ||=p.id;
  return p;
}
function transfer(g) {
  const next=g.players.find(t=>!t.bot&&t.online)||g.players.find(t=>!t.bot);
  if(!next) rooms.delete(g.code); else g.host=next.id;
}
function qr(url) {
  const q=new QRCode(-1,0);
  q.addData(url);q.make();
  const size=q.getModuleCount()+8;
  let d='';
  q.modules.forEach((row,y)=>row.forEach((on,x)=>{if(on)d+='M'+(x+4)+' '+(y+4)+'h1v1h-1z'}));
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+size+' '+size+'" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path fill="#0a1221" d="'+d+'"/></svg>';
}
function dispatch(a,port,ips) {
  check(a && typeof a==='object','请求无效');
  if(a.type==='network') return {ips:ips(),port};
  if(a.type==='qr') {
    check(typeof a.url==='string' && /^http:\/\/[\d.]+:\d{1,5}\/\?room=\d{4}$/.test(a.url) && a.url.length<=60,'地址无效');
    return {svg:qr(a.url)};
  }
  let g=rooms.get(a.code),p;
  if(a.type==='create') {
    check(rooms.size<300,'房间过多，请稍后再试');
    let code;
    do {code=String(randomInt(1000,10000))} while(rooms.has(code));
    g={code,phase:'lobby',players:[],rev:0,variants:{}};
    p=add(g,a.name);
    rooms.set(code,g);
  } else {
    if(!g) return {expired:true,error:'找不到房间，请核对房间号'};
    if(a.type==='join') p=add(g,a.name);
    else {
      p=g.players.find(t=>t.token && t.token===a.token);
      if(!p) return {expired:true,error:'座位已失效，请重新加入'};
      p.seen=Date.now();
      if(!p.online) {p.online=true;g.rev++}
      if(a.type==='poll') return a.rev===g.rev?{}:{state:view(g,p)};
      if(a.type==='leave') {
        if(['lobby','over'].includes(g.phase)) g.players.splice(g.players.indexOf(p),1);
        else {p.token=null;p.bot=true}
        if(p.id===g.host) transfer(g);
        g.rev++;
        return {left:true};
      }
      if(['start','bot','remove','reset','variant'].includes(a.type)) {
        check(g.host===p.id,'仅房主可操作');
        if(a.type==='reset') {
          check(g.phase!=='lobby');
          reset(g);
        } else {
          check(g.phase==='lobby');
          if(a.type==='variant') {
            check(typeof a.enabled==='boolean'&&
              (a.key==='inquisitor'||a.key==='factions'||a.key==='draft'&&g.players.length===2));
            g.variants[a.key]=a.enabled;
          }
          if(a.type==='bot') {
            const names=botNames.filter(n=>!g.players.some(t=>t.name===n));
            check(names.length,'房间已满');
            add(g,choose(names),true);
          }
          if(a.type==='remove') {
            const i=g.players.findIndex(t=>t.id===a.target && t!==p);
            check(i>=0);
            g.players.splice(i,1);
          }
          if(a.type==='start') {
            check(g.players.every(t=>t.online),'请先移除离线玩家');
            start(g);
          }
        }
      } else {
        check(g.phase!=='lobby' && g.phase!=='over');
        act(g,p,a);
      }
    }
  }
  g.rev++;
  g.nextBot=Date.now()+800;
  return {state:view(g,p),token:p.token};
}
function tick(now=Date.now()) {
  for(const g of rooms.values()) {
    const humans=g.players.filter(p=>!p.bot);
    if(!humans.length || humans.every(p=>now-p.seen>2*3600000)) {rooms.delete(g.code);continue}
    for(const t of humans) if(t.online && now-t.seen>15000) {t.online=false;g.rev++}
    const host=humans.find(t=>t.id===g.host);
    if(!g.fixedHost && host && now-host.seen>45000 && humans.some(t=>t.online)) {transfer(g);g.rev++}
    if(g.phase==='lobby'||g.phase==='over'||now<g.nextBot||!humans.some(t=>t.online)) continue;
    const candidates=g.players.filter(t=>(t.bot||now-t.seen>45000)&&needs(g,t));
    if(!candidates.length) continue;
    const p=candidates[0];
    act(g,p,{...plan(g,p),serial:g.serial,phase:g.phase});
    g.rev++;
    g.nextBot=now+(g.phase==='turn'?1050:560);
  }
}
module.exports={rooms,dispatch,tick,qr};

};
  const {rooms,dispatch,tick,qr}=load('./rooms');
  const table=()=>rooms.values().next().value;
  const journal=[];
  function apply(entry,replay=false) {
    const g=table(),rev=g?.rev;
    event=entry;
    index=0;
    let result;
    try {
      if(entry.command) {
        result=dispatch(entry.command);
        if(entry.command.type==='create') table().fixedHost=true;
      } else if(g) {
        if(replay) g.players.forEach((p,i)=>{if(entry.seen[i]!=null)p.seen=entry.seen[i]});
        else entry.seen=g.players.map(p=>p.seen);
        tick(entry.at);
      }
    } catch(e) {
      if(replay&&!entry.failed) throw e;
      entry.failed=true;
      result={error:e.message};
    } finally {
      event=null;
    }
    if(rev!==table()?.rev) journal.push(entry);
    return result;
  }
  for(const entry of saved||[]) apply(entry,true);
  if(saved?.length&&table()) {
    for(const p of table().players) if(p.token) p.seen=Date.now();
  }
  return {journal, qr, table, run(command) {
    return apply({at:Date.now(),r:[],command});
  }};
};
