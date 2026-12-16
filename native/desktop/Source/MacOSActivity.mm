#import <Foundation/Foundation.h>
#include "MacOSActivity.h"

struct MacOSActivity::Impl
{
    id<NSObject> token = nil;

    Impl()
    {
        @autoreleasepool
        {
            const NSActivityOptions options = NSActivityUserInitiatedAllowingIdleSystemSleep
                                            | NSActivityLatencyCritical;
            token = [[NSProcessInfo processInfo] beginActivityWithOptions: options
                                                                   reason: @"XenSonar real-time audio engine and instrument"];
           #if ! __has_feature (objc_arc)
            [token retain];
           #endif
        }
    }

    ~Impl()
    {
        @autoreleasepool
        {
            if (token != nil)
            {
                [[NSProcessInfo processInfo] endActivity: token];
               #if ! __has_feature (objc_arc)
                [token release];
               #endif
                token = nil;
            }
        }
    }
};

MacOSActivity::MacOSActivity()
    : impl (std::make_unique<Impl>())
{
}

MacOSActivity::~MacOSActivity() = default;
